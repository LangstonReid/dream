-- Retrieval for large events uses an index built for that event alone.
--
-- Comparing every Dream with every Give is exact but grows with the square of
-- the event: about 4.5 minutes for 1,000 attendees with three Dreams and three
-- Gives each, on the small database. For an event with 1,500 or more Gives,
-- retrieve_matching_candidates_slice now builds a temporary table of that
-- event's Gives with an HNSW index, finds each Dream's nearest Gives through
-- it, and drops it when the call ends. Nothing is shared with other events,
-- so it cannot drop candidates the way the shared index did, and nothing
-- persistent is created or has to be cleaned up.
--
-- An index is approximate, so every call checks itself: for the first 25
-- Dreams of the slice it also computes the exact nearest Gives and counts how
-- many the index found. Below 97% (or on any error at all) the call falls back
-- to the exact search for a slice sized as before, so quality never drops
-- quietly. The reply says which path ran and the recall measured:
--   {"inserted": n, "done": bool, "indexed": bool, "recall": r, "note": text}
-- Events with fewer than 1,500 Gives run exactly as before, unchanged.
--
-- The ranking after the neighbours are found (the re-rank, the exclusions, the
-- top p_per_dream) is the existing statement, copied unchanged.

CREATE OR REPLACE FUNCTION public.retrieve_slice_indexed(
  p_run_id UUID,
  p_event_id UUID,
  p_per_dream INTEGER,
  p_slice UUID[]
)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, extensions
  SET statement_timeout = '300s'
AS $$
DECLARE
  v_per INTEGER := GREATEST(p_per_dream * 4, 20);
  v_recall DOUBLE PRECISION;
  v_inserted INTEGER;
BEGIN
  -- This event's Gives, with an index of their own.
  CREATE TEMP TABLE tmp_give_side ON COMMIT DROP AS
    SELECT ge.give_id, ge.attendee_id, ge.text_hash,
           ge.embedding::extensions.vector(1536) AS embedding,
           gv.category, COALESCE(gv.tags, '{}'::text[]) AS tags
    FROM public.matching_embeddings ge
    JOIN public.gives gv ON gv.id = ge.give_id
    WHERE ge.event_id = p_event_id AND ge.source_kind = 'give';
  CREATE INDEX ON tmp_give_side USING hnsw (embedding extensions.vector_cosine_ops);
  ANALYZE tmp_give_side;

  -- Nearest Gives per Dream through the index. Room is left for the person's
  -- own Gives, which are skipped.
  PERFORM set_config('hnsw.ef_search', '200', true);
  PERFORM set_config('enable_seqscan', 'off', true);
  CREATE TEMP TABLE tmp_neighbours ON COMMIT DROP AS
    SELECT ds.dream_id, ds.attendee_id AS dream_attendee_id, ds.text_hash AS dream_text_hash,
           ds.category AS dream_category, ds.tags AS dream_tags,
           g.give_id, g.attendee_id AS give_attendee_id, g.text_hash AS give_text_hash,
           g.category AS give_category, g.tags AS give_tags,
           g.cosine
    FROM (
      SELECT e.dream_id, e.attendee_id, e.text_hash,
             e.embedding::extensions.vector(1536) AS embedding,
             d.category, COALESCE(d.tags, '{}'::text[]) AS tags
      FROM public.matching_embeddings e
      JOIN public.dreams d ON d.id = e.dream_id
      WHERE e.event_id = p_event_id AND e.source_kind = 'dream' AND d.attendee_id IS NOT NULL
        AND e.dream_id = ANY(p_slice)
    ) ds
    CROSS JOIN LATERAL (
      SELECT x.give_id, x.attendee_id, x.text_hash, x.category, x.tags, x.cosine
      FROM (
        SELECT ge.give_id, ge.attendee_id, ge.text_hash, ge.category, ge.tags,
               1 - (ge.embedding <=> ds.embedding) AS cosine
        FROM tmp_give_side ge
        ORDER BY ge.embedding <=> ds.embedding
        LIMIT v_per + 8
      ) x
      WHERE x.attendee_id <> ds.attendee_id
      ORDER BY x.cosine DESC, x.give_id
      LIMIT v_per
    ) g;
  PERFORM set_config('enable_seqscan', 'on', true);

  -- Check the index against the exact answer for a sample of this slice.
  SELECT COALESCE(SUM(r.hit)::DOUBLE PRECISION / NULLIF(SUM(r.total), 0), 1.0) INTO v_recall
  FROM (
    SELECT s.dream_id,
           COUNT(*) FILTER (WHERE n.give_id IS NOT NULL) AS hit,
           COUNT(*) AS total
    FROM (
      SELECT e.dream_id, e.attendee_id, e.embedding::extensions.vector(1536) AS embedding
      FROM public.matching_embeddings e
      WHERE e.event_id = p_event_id AND e.source_kind = 'dream'
        AND e.dream_id = ANY(p_slice[1:25])
    ) s
    CROSS JOIN LATERAL (
      SELECT ge.give_id
      FROM tmp_give_side ge
      WHERE ge.attendee_id <> s.attendee_id
      ORDER BY (1 - (ge.embedding <=> s.embedding)) DESC, ge.give_id
      LIMIT v_per
    ) ex
    LEFT JOIN tmp_neighbours n ON n.dream_id = s.dream_id AND n.give_id = ex.give_id
    GROUP BY s.dream_id
  ) r;
  IF v_recall < 0.97 THEN
    RETURN jsonb_build_object('fallback', true, 'recall', v_recall);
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
  neighbours AS (
    SELECT * FROM tmp_neighbours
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

  RETURN jsonb_build_object('inserted', v_inserted, 'recall', v_recall);
END;
$$;

REVOKE ALL ON FUNCTION public.retrieve_slice_indexed(UUID, UUID, INTEGER, UUID[])
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.retrieve_slice_indexed(UUID, UUID, INTEGER, UUID[])
  TO service_role;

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
  v_exact_limit INTEGER;
  v_slice UUID[];
  v_inserted INTEGER;
  v_done BOOLEAN;
  v_indexed BOOLEAN;
  v_result JSONB;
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
  v_exact_limit := GREATEST(100, p_comparisons / GREATEST(v_gives, 1));
  v_indexed := v_gives >= 1500;
  v_limit := CASE WHEN v_indexed THEN 1500 ELSE v_exact_limit END;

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
  v_done := cardinality(v_slice) < v_limit;

  IF v_indexed THEN
    BEGIN
      v_result := public.retrieve_slice_indexed(p_run_id, p_event_id, p_per_dream, v_slice);
    EXCEPTION WHEN OTHERS THEN
      v_result := jsonb_build_object('fallback', true, 'error', SQLERRM);
    END;
    IF jsonb_exists(v_result, 'fallback') THEN
      -- The index was not used or not good enough: search exactly, on a slice
      -- small enough for that.
      v_indexed := false;
      IF cardinality(v_slice) > v_exact_limit THEN
        v_slice := v_slice[1:v_exact_limit];
        v_done := false;
      END IF;
    ELSE
      v_inserted := (v_result->>'inserted')::INTEGER;
    END IF;
  END IF;

  IF NOT v_indexed THEN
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
  END IF;

  UPDATE public.matching_runs
  SET retrieval_cursor = v_slice[cardinality(v_slice)]
  WHERE id = p_run_id;

  RETURN jsonb_build_object(
    'inserted', v_inserted,
    'done', v_done,
    'indexed', v_indexed,
    'recall', v_result->'recall',
    'note', COALESCE(v_result->'error', 'null'::jsonb)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.retrieve_matching_candidates_slice(UUID, UUID, INTEGER, INTEGER)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.retrieve_matching_candidates_slice(UUID, UUID, INTEGER, INTEGER)
  TO service_role;
