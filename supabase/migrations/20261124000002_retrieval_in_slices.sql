-- Retrieval works through the Dreams in slices.
--
-- retrieve_matching_candidates searched every Dream against every Give in one
-- statement. The work grows with the square of the event: 300 attendees is 900
-- Dreams against 900 Gives and takes about 17 seconds, 1,000 attendees is
-- 3,000 against 3,000 and takes minutes, longer than the 2 minutes the
-- connection to the database allows ("upstream request timeout"). Every retry
-- started the same long search again and the run failed.
--
-- retrieve_matching_candidates_slice does one slice per call. A slice is as
-- many Dreams as keep the work near p_comparisons (Dreams times Gives), so an
-- event of 300 attendees is still one call, and 1,000 attendees is about six
-- calls of a few seconds each. The run remembers where it stopped in
-- matching_runs.retrieval_cursor, so a call that is cut short, or another
-- worker, carries on from there. A Dream's candidates do not depend on which
-- slice it is in: the search, the re-rank and the exclusions are the ones in
-- 20261113000003, unchanged. Re-running a slice inserts nothing new.
--
-- The call returns {"inserted": n, "done": bool}, or {"busy": true} when
-- another call holds the run (see 20261124000001). Apply this migration before
-- the code that calls it ships. The old function stays, unused.

ALTER TABLE public.matching_runs
  ADD COLUMN IF NOT EXISTS retrieval_cursor UUID;

CREATE OR REPLACE FUNCTION public.retrieve_matching_candidates_slice(
  p_run_id UUID,
  p_event_id UUID,
  p_per_dream INTEGER DEFAULT 5,
  p_comparisons INTEGER DEFAULT 1500000
)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, extensions
  SET statement_timeout = '300s'
AS $$
DECLARE
  v_after UUID;
  v_gives INTEGER;
  v_limit INTEGER;
  v_slice UUID[];
  v_inserted INTEGER;
BEGIN
  IF NOT pg_try_advisory_xact_lock(
    hashtextextended('retrieve_matching_candidates:' || p_run_id::text, 0)
  ) THEN
    RETURN jsonb_build_object('busy', true);
  END IF;

  SELECT retrieval_cursor INTO v_after FROM public.matching_runs WHERE id = p_run_id;

  SELECT COUNT(*) INTO v_gives
  FROM public.matching_embeddings
  WHERE event_id = p_event_id AND source_kind = 'give';
  v_limit := GREATEST(100, p_comparisons / GREATEST(v_gives, 1));

  SELECT COALESCE(array_agg(s.dream_id ORDER BY s.dream_id), '{}'::uuid[]) INTO v_slice
  FROM (
    SELECT e.dream_id
    FROM public.matching_embeddings e
    JOIN public.dreams d ON d.id = e.dream_id
    WHERE e.event_id = p_event_id AND e.source_kind = 'dream' AND d.attendee_id IS NOT NULL
      AND (v_after IS NULL OR e.dream_id > v_after)
    ORDER BY e.dream_id
    LIMIT v_limit
  ) s;

  IF cardinality(v_slice) = 0 THEN
    RETURN jsonb_build_object('inserted', 0, 'done', true);
  END IF;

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
      AND e.dream_id = ANY(v_slice)
  ),
  -- The event's gives, read once. Searching this set cannot use the shared
  -- vector index, so the search is exact whatever else the table holds.
  give_side AS MATERIALIZED (
    SELECT ge.give_id, ge.attendee_id, ge.text_hash, ge.embedding,
           gv.category, COALESCE(gv.tags, '{}'::text[]) AS tags
    FROM public.matching_embeddings ge
    JOIN public.gives gv ON gv.id = ge.give_id
    WHERE ge.event_id = p_event_id AND ge.source_kind = 'give'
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
             ge.category, ge.tags,
             1 - (ge.embedding <=> ds.embedding) AS cosine
      FROM give_side ge
      WHERE ge.attendee_id <> ds.attendee_id
      ORDER BY ge.embedding <=> ds.embedding, ge.give_id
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

  UPDATE public.matching_runs
  SET retrieval_cursor = v_slice[cardinality(v_slice)]
  WHERE id = p_run_id;

  RETURN jsonb_build_object('inserted', v_inserted, 'done', cardinality(v_slice) < v_limit);
END;
$$;

REVOKE ALL ON FUNCTION public.retrieve_matching_candidates_slice(UUID, UUID, INTEGER, INTEGER)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.retrieve_matching_candidates_slice(UUID, UUID, INTEGER, INTEGER)
  TO service_role;
