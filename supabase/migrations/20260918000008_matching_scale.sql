-- Matching at scale: HNSW retrieval in SQL, score cache, spend tracking,
-- stuck-run recovery, event schedule fields, cross-event flags.
--
-- Before this migration retrieval loaded every embedding for the event into
-- Node and compared every dream against every give in a loop. For 1,000
-- attendees that is roughly 4 million cosine computations over 100 MB of
-- JSON per run step. Retrieval now runs as one SQL statement against an
-- HNSW index, and a scored pair is never sent to the model twice.

-- ── 1. Vector index ─────────────────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS matching_embeddings_embedding_hnsw_idx
  ON public.matching_embeddings
  USING hnsw (embedding extensions.vector_cosine_ops)
  WITH (m = 16, ef_construction = 64);

-- ── 2. Score cache ──────────────────────────────────────────────────────────
-- Keyed by the text hashes the embedding stage already computes. A pair is
-- re-scored only when either side's text changed.
CREATE TABLE IF NOT EXISTS public.matching_scores (
  dream_text_hash TEXT NOT NULL,
  give_text_hash TEXT NOT NULL,
  helpfulness_score SMALLINT NOT NULL CHECK (helpfulness_score BETWEEN 0 AND 100),
  triggering_lens TEXT NOT NULL,
  one_line_explanation TEXT NOT NULL,
  verification_status TEXT NOT NULL CHECK (verification_status IN ('not_required', 'passed', 'failed')),
  verification_reason TEXT,
  scoring_model TEXT NOT NULL,
  prompt_version TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (dream_text_hash, give_text_hash)
);

ALTER TABLE public.matching_scores ENABLE ROW LEVEL SECURITY;
-- No policies on purpose: only the service role (the worker) reads or writes.

-- ── 3. Spend tracking ───────────────────────────────────────────────────────
ALTER TABLE public.events
  ADD COLUMN IF NOT EXISTS ai_budget_cents INTEGER NOT NULL DEFAULT 2000 CHECK (ai_budget_cents >= 0),
  ADD COLUMN IF NOT EXISTS ai_spend_cents INTEGER NOT NULL DEFAULT 0 CHECK (ai_spend_cents >= 0);

COMMENT ON COLUMN public.events.ai_budget_cents IS
  'Matching spend ceiling per event in US cents. Fixed default, not organizer-editable. The worker stops scoring when ai_spend_cents reaches it.';

CREATE TABLE IF NOT EXISTS public.ai_usage_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  run_id UUID REFERENCES public.matching_runs(id) ON DELETE SET NULL,
  purpose TEXT NOT NULL,
  model TEXT NOT NULL,
  input_tokens INTEGER NOT NULL DEFAULT 0,
  output_tokens INTEGER NOT NULL DEFAULT 0,
  cost_cents NUMERIC(10, 4) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS ai_usage_log_event_created_idx
  ON public.ai_usage_log (event_id, created_at DESC);
ALTER TABLE public.ai_usage_log ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Event managers can view ai usage" ON public.ai_usage_log;
CREATE POLICY "Event managers can view ai usage"
  ON public.ai_usage_log FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.events e
      WHERE e.id = ai_usage_log.event_id AND e.organizer_id = auth.uid()
    )
  );

-- Atomic spend increment. Returns the new total so the caller can compare
-- against the budget without a second round trip.
CREATE OR REPLACE FUNCTION public.record_ai_spend(
  p_event_id UUID,
  p_run_id UUID,
  p_purpose TEXT,
  p_model TEXT,
  p_input_tokens INTEGER,
  p_output_tokens INTEGER,
  p_cost_cents NUMERIC
)
RETURNS TABLE (spend_cents INTEGER, budget_cents INTEGER)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  INSERT INTO public.ai_usage_log (event_id, run_id, purpose, model, input_tokens, output_tokens, cost_cents)
  VALUES (p_event_id, p_run_id, p_purpose, p_model, p_input_tokens, p_output_tokens, p_cost_cents);

  RETURN QUERY
  UPDATE public.events e
  SET ai_spend_cents = e.ai_spend_cents + CEIL(p_cost_cents)::INTEGER
  WHERE e.id = p_event_id
  RETURNING e.ai_spend_cents, e.ai_budget_cents;
END;
$$;
REVOKE ALL ON FUNCTION public.record_ai_spend(UUID, UUID, TEXT, TEXT, INTEGER, INTEGER, NUMERIC) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_ai_spend(UUID, UUID, TEXT, TEXT, INTEGER, INTEGER, NUMERIC) TO service_role;

-- ── 4. Retrieval in SQL ─────────────────────────────────────────────────────
-- For every dream in the event, the top p_per_dream gives by cosine
-- similarity, re-ranked with the same weights the Node code used:
-- 0.85 * cosine + 0.10 * tag Jaccard + 0.05 * same category.
-- Excludes the dreamer's own gives, pairs already suggested or matched, and
-- attendee pairs with a legacy (pre dream/give) decision.
CREATE OR REPLACE FUNCTION public.retrieve_matching_candidates(
  p_run_id UUID,
  p_event_id UUID,
  p_per_dream INTEGER DEFAULT 5
)
RETURNS INTEGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, extensions
AS $$
DECLARE
  v_inserted INTEGER;
BEGIN
  -- HNSW returns approximate neighbours; ask for more than we keep so the
  -- re-rank and exclusions still leave p_per_dream rows.
  PERFORM set_config('hnsw.ef_search', GREATEST(40, p_per_dream * 8)::text, true);

  WITH excluded_pairs AS (
    SELECT dream_id, give_id FROM public.match_suggestions
    WHERE event_id = p_event_id AND dream_id IS NOT NULL AND give_id IS NOT NULL
    UNION
    SELECT dream_id, give_id FROM public.matches
    WHERE event_id = p_event_id AND status <> 'deleted'
      AND dream_id IS NOT NULL AND give_id IS NOT NULL
  ),
  excluded_people AS (
    SELECT attendee_a_id AS a, attendee_b_id AS b FROM public.match_suggestions
    WHERE event_id = p_event_id AND pair_state IN ('accepted', 'denied')
      AND (dream_id IS NULL OR give_id IS NULL)
      AND attendee_a_id IS NOT NULL AND attendee_b_id IS NOT NULL
    UNION
    SELECT attendee_a_id, attendee_b_id FROM public.matches
    WHERE event_id = p_event_id AND status <> 'deleted'
      AND (dream_id IS NULL OR give_id IS NULL)
      AND attendee_a_id IS NOT NULL AND attendee_b_id IS NOT NULL
  ),
  dream_side AS (
    SELECT e.dream_id, e.attendee_id, e.text_hash, e.embedding,
           d.category, COALESCE(d.tags, '{}'::text[]) AS tags
    FROM public.matching_embeddings e
    JOIN public.dreams d ON d.id = e.dream_id
    WHERE e.event_id = p_event_id AND e.source_kind = 'dream' AND d.attendee_id IS NOT NULL
  ),
  neighbours AS (
    SELECT ds.dream_id, ds.attendee_id AS dream_attendee_id, ds.text_hash AS dream_text_hash,
           ds.category AS dream_category, ds.tags AS dream_tags,
           g.give_id, g.attendee_id AS give_attendee_id, g.text_hash AS give_text_hash,
           g.category AS give_category, g.tags AS give_tags,
           g.cosine
    FROM dream_side ds
    CROSS JOIN LATERAL (
      SELECT ge.give_id, ge.attendee_id, ge.text_hash,
             gv.category, COALESCE(gv.tags, '{}'::text[]) AS tags,
             1 - (ge.embedding <=> ds.embedding) AS cosine
      FROM public.matching_embeddings ge
      JOIN public.gives gv ON gv.id = ge.give_id
      WHERE ge.event_id = p_event_id AND ge.source_kind = 'give'
        AND ge.attendee_id <> ds.attendee_id
      ORDER BY ge.embedding <=> ds.embedding
      LIMIT GREATEST(p_per_dream * 4, 20)
    ) g
  ),
  scored AS (
    SELECT n.*,
           0.85 * n.cosine
           + 0.10 * (
               CASE WHEN cardinality(n.dream_tags) + cardinality(n.give_tags) = 0 THEN 0
               ELSE (
                 SELECT COUNT(*)::float FROM (
                   SELECT lower(trim(t)) FROM unnest(n.dream_tags) t
                   INTERSECT
                   SELECT lower(trim(t)) FROM unnest(n.give_tags) t
                 ) i
               ) / NULLIF((
                 SELECT COUNT(*)::float FROM (
                   SELECT lower(trim(t)) FROM unnest(n.dream_tags) t
                   UNION
                   SELECT lower(trim(t)) FROM unnest(n.give_tags) t
                 ) u
               ), 0)
               END)
           + 0.05 * (CASE WHEN n.dream_category IS NOT NULL
                          AND lower(trim(n.dream_category)) = lower(trim(COALESCE(n.give_category, '')))
                     THEN 1 ELSE 0 END) AS retrieval_score
    FROM neighbours n
    WHERE NOT EXISTS (SELECT 1 FROM excluded_pairs x WHERE x.dream_id = n.dream_id AND x.give_id = n.give_id)
      AND NOT EXISTS (
        SELECT 1 FROM excluded_people p
        WHERE (p.a = n.dream_attendee_id AND p.b = n.give_attendee_id)
           OR (p.b = n.dream_attendee_id AND p.a = n.give_attendee_id)
      )
  ),
  ranked AS (
    SELECT s.*, ROW_NUMBER() OVER (PARTITION BY s.dream_id ORDER BY s.retrieval_score DESC, s.give_id) AS rn
    FROM scored s
  ),
  inserted AS (
    INSERT INTO public.matching_run_candidates
      (run_id, event_id, dream_id, give_id, dream_attendee_id, give_attendee_id,
       retrieval_score, dream_text_hash, give_text_hash)
    SELECT p_run_id, p_event_id, r.dream_id, r.give_id, r.dream_attendee_id, r.give_attendee_id,
           r.retrieval_score, r.dream_text_hash, r.give_text_hash
    FROM ranked r
    WHERE r.rn <= p_per_dream
    ON CONFLICT (run_id, dream_id, give_id) DO NOTHING
    RETURNING 1
  )
  SELECT COUNT(*) INTO v_inserted FROM inserted;

  RETURN v_inserted;
END;
$$;
REVOKE ALL ON FUNCTION public.retrieve_matching_candidates(UUID, UUID, INTEGER) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.retrieve_matching_candidates(UUID, UUID, INTEGER) TO service_role;

-- ── 5. Stuck-run recovery ───────────────────────────────────────────────────
-- A run that has not moved in 30 minutes is retried, and failed once it has
-- used its retries. Called by the matching cron before advancing runs.
CREATE OR REPLACE FUNCTION public.recover_stuck_matching_runs(p_stale_minutes INTEGER DEFAULT 30)
RETURNS INTEGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_count INTEGER;
BEGIN
  WITH stuck AS (
    UPDATE public.matching_runs r
    SET retry_count = LEAST(r.retry_count + 1, 3),
        status = CASE WHEN r.retry_count + 1 >= 3 THEN 'failed' ELSE r.status END,
        completed_at = CASE WHEN r.retry_count + 1 >= 3 THEN NOW() ELSE NULL END,
        error_message = 'Run made no progress for ' || p_stale_minutes || ' minutes and was ' ||
                        CASE WHEN r.retry_count + 1 >= 3 THEN 'failed.' ELSE 'retried.' END
    WHERE r.status IN ('queued', 'embedding', 'retrieving', 'scoring')
      AND r.updated_at < NOW() - make_interval(mins => p_stale_minutes)
    RETURNING 1
  )
  SELECT COUNT(*) INTO v_count FROM stuck;
  RETURN v_count;
END;
$$;
REVOKE ALL ON FUNCTION public.recover_stuck_matching_runs(INTEGER) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.recover_stuck_matching_runs(INTEGER) TO service_role;

-- ── 6. Event schedule ───────────────────────────────────────────────────────
-- event_date stays for now. starts_at/ends_at/timezone let the post-event
-- crons fire at the right moment instead of guessing from a date string.
ALTER TABLE public.events
  ADD COLUMN IF NOT EXISTS starts_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS ends_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS timezone TEXT;

-- ── 7. Cross-event matching flags ───────────────────────────────────────────
-- Off by default. Both the event and the attendee opt in. Retrieval across
-- events lands once attendee accounts give one person one identity across
-- their events; until then these columns only record consent.
ALTER TABLE public.events
  ADD COLUMN IF NOT EXISTS cross_event_matching BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE public.event_attendees
  ADD COLUMN IF NOT EXISTS cross_event_opt_in BOOLEAN NOT NULL DEFAULT FALSE;
