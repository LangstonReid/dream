-- Retrieval finds every candidate, however many events the table holds.
--
-- retrieve_matching_candidates asked the shared HNSW index for the 64 nearest
-- vectors and only then kept the ones from this event. With one event that is
-- harmless. With many events most of the 64 belong to other events or are
-- Dreams, so a Dream asking for 32 Gives could get 8, and the run finished
-- without an error and with fewer candidates than it should have.
--
-- It now searches the event's own Gives exactly. An event holds hundreds to a
-- few thousand Gives, so this is cheap, and it does not depend on the index or
-- on how many other events exist. Ranking is unchanged: the 32 nearest Gives
-- by cosine for each Dream, then the same re-rank (0.85 cosine, 0.10 tags,
-- 0.05 category), the same exclusions and the same top p_per_dream. Ties in
-- distance now break by Give id, so the result is the same on every run.
--
-- The function keeps its 5 minute statement limit here, because a replaced
-- function does not keep the setting from 20261113000001.

CREATE OR REPLACE FUNCTION public.retrieve_matching_candidates(
  p_run_id UUID,
  p_event_id UUID,
  p_per_dream INTEGER DEFAULT 5
)
RETURNS INTEGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, extensions
  SET statement_timeout = '300s'
AS $$
DECLARE
  v_inserted INTEGER;
BEGIN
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

  RETURN v_inserted;
END;
$$;
REVOKE ALL ON FUNCTION public.retrieve_matching_candidates(UUID, UUID, INTEGER)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.retrieve_matching_candidates(UUID, UUID, INTEGER)
  TO service_role;
