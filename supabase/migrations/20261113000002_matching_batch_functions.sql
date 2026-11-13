-- Two functions that fold several small reads of one scoring batch into one
-- request each. They return what the existing queries return, so the matching
-- result does not change. The older functions and queries stay in place.

-- ── 1. Claim a batch together with its cached scores ────────────────────────
-- Same rule as claim_matching_candidates: up to five queued pairs that share
-- one Dream, taken with FOR UPDATE SKIP LOCKED. Two differences:
--   * It also returns the cached scores for the claimed pairs, which the worker
--     used to read in a second request.
--   * The Dream is one that no other claim is taking at this moment. Under many
--     workers the old function sent every claim to the same top Dream, so most
--     of them skipped its locked rows and came back with fewer than five pairs
--     or none.
CREATE OR REPLACE FUNCTION public.claim_matching_batch(
  p_run_id UUID,
  p_limit INTEGER DEFAULT 5
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_dream UUID;
  v_candidate RECORD;
  v_candidates JSONB;
  v_scores JSONB;
  v_model TEXT;
  v_version TEXT;
BEGIN
  UPDATE public.matching_run_candidates
  SET
    state = CASE WHEN attempts >= 3 THEN 'failed' ELSE 'queued' END,
    error_message = 'Previous processing claim expired'
  WHERE run_id = p_run_id
    AND state = 'processing'
    AND updated_at < NOW() - INTERVAL '5 minutes';

  -- Walk the Dreams that still have queued pairs, best first, and take the
  -- first one no other claim holds. The lock lasts only until this call ends.
  FOR v_candidate IN
    SELECT c.dream_id
    FROM public.matching_run_candidates c
    WHERE c.run_id = p_run_id
      AND c.state = 'queued'
      AND c.attempts < 3
    GROUP BY c.dream_id
    ORDER BY MAX(c.retrieval_score) DESC, c.dream_id
  LOOP
    IF pg_try_advisory_xact_lock(
      hashtextextended(p_run_id::text || v_candidate.dream_id::text, 0)
    ) THEN
      v_dream := v_candidate.dream_id;
      EXIT;
    END IF;
  END LOOP;

  IF v_dream IS NULL THEN
    RETURN jsonb_build_object('candidates', '[]'::jsonb, 'scores', '[]'::jsonb);
  END IF;

  WITH claimable AS (
    SELECT c.id
    FROM public.matching_run_candidates c
    WHERE c.run_id = p_run_id
      AND c.dream_id = v_dream
      AND c.state = 'queued'
      AND c.attempts < 3
    ORDER BY c.retrieval_score DESC, c.id
    FOR UPDATE OF c SKIP LOCKED
    LIMIT LEAST(GREATEST(p_limit, 1), 5)
  ),
  claimed AS (
    UPDATE public.matching_run_candidates c
    SET state = 'processing', attempts = c.attempts + 1
    FROM claimable
    WHERE c.id = claimable.id
    RETURNING c.*
  )
  SELECT COALESCE(jsonb_agg(to_jsonb(claimed)), '[]'::jsonb)
  INTO v_candidates
  FROM claimed;

  SELECT r.scoring_model, r.prompt_version
  INTO v_model, v_version
  FROM public.matching_runs r
  WHERE r.id = p_run_id;

  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'dream_text_hash', s.dream_text_hash,
    'give_text_hash', s.give_text_hash,
    'helpfulness_score', s.helpfulness_score,
    'triggering_lens', s.triggering_lens,
    'one_line_explanation', s.one_line_explanation,
    'verification_status', s.verification_status,
    'verification_reason', s.verification_reason
  )), '[]'::jsonb)
  INTO v_scores
  FROM public.matching_scores s
  JOIN jsonb_to_recordset(v_candidates)
    AS c(dream_text_hash TEXT, give_text_hash TEXT)
    ON s.dream_text_hash = c.dream_text_hash
   AND s.give_text_hash = c.give_text_hash
  WHERE s.scoring_model = v_model
    AND s.prompt_version = v_version;

  RETURN jsonb_build_object('candidates', v_candidates, 'scores', v_scores);
END;
$$;

-- Supabase also grants new functions to anon and authenticated directly, so
-- revoke from those by name as well (see 20261107000001).
REVOKE ALL ON FUNCTION public.claim_matching_batch(UUID, INTEGER)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_matching_batch(UUID, INTEGER) TO service_role;

-- ── 2. Read a batch's sources again in one request ──────────────────────────
-- The worker re-reads the Dreams, Gives and profiles of just the pairs in a
-- batch after the model answers, to catch text edited meanwhile. Same three
-- reads as before, returned together.
CREATE OR REPLACE FUNCTION public.get_pair_sources(
  p_event_id UUID,
  p_dream_ids UUID[],
  p_give_ids UUID[],
  p_attendee_ids UUID[]
)
RETURNS JSONB
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'dreams', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'id', d.id, 'attendee_id', d.attendee_id, 'description', d.description,
        'category', d.category, 'tags', d.tags))
      FROM public.dreams d
      WHERE d.id = ANY(p_dream_ids)
    ), '[]'::jsonb),
    'gives', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'id', g.id, 'attendee_id', g.attendee_id, 'description', g.description,
        'category', g.category, 'tags', g.tags))
      FROM public.gives g
      WHERE g.id = ANY(p_give_ids)
    ), '[]'::jsonb),
    'profiles', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'attendee_id', p.attendee_id, 'occupation', p.occupation,
        'one_liner', p.one_liner))
      FROM public.attendee_profiles p
      WHERE p.event_id = p_event_id
        AND p.attendee_id = ANY(p_attendee_ids)
    ), '[]'::jsonb)
  );
$$;

REVOKE ALL ON FUNCTION public.get_pair_sources(UUID, UUID[], UUID[], UUID[])
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_pair_sources(UUID, UUID[], UUID[], UUID[]) TO service_role;
