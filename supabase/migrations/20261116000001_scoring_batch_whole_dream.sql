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
  v_candidate RECORD;
  v_candidates JSONB;
  v_scores JSONB;
  v_model TEXT;
  v_version TEXT;
  v_spend NUMERIC;
BEGIN
  UPDATE public.matching_run_candidates
  SET
    state = CASE WHEN attempts >= 3 THEN 'failed' ELSE 'queued' END,
    error_message = 'Previous processing claim expired'
  WHERE run_id = p_run_id
    AND state = 'processing'
    AND updated_at < NOW() - INTERVAL '5 minutes';

  v_candidates := '[]'::jsonb;
  FOR v_candidate IN
    SELECT c.dream_id
    FROM public.matching_run_candidates c
    WHERE c.run_id = p_run_id
      AND c.state = 'queued'
      AND c.attempts < 3
    GROUP BY c.dream_id
    ORDER BY MAX(c.retrieval_score) DESC, c.dream_id
  LOOP
    CONTINUE WHEN NOT pg_try_advisory_xact_lock(
      hashtextextended(p_run_id::text || v_candidate.dream_id::text, 0)
    );

    WITH claimable AS (
      SELECT c.id
      FROM public.matching_run_candidates c
      WHERE c.run_id = p_run_id
        AND c.dream_id = v_candidate.dream_id
        AND c.state = 'queued'
        AND c.attempts < 3
      ORDER BY c.retrieval_score DESC, c.id
      FOR UPDATE OF c SKIP LOCKED
      LIMIT LEAST(GREATEST(p_limit, 1), 10)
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

    EXIT WHEN jsonb_array_length(v_candidates) > 0;
  END LOOP;

  IF jsonb_array_length(v_candidates) = 0 THEN
    RETURN jsonb_build_object('candidates', '[]'::jsonb, 'scores', '[]'::jsonb);
  END IF;

  SELECT r.scoring_model, r.prompt_version, r.spend_cents
  INTO v_model, v_version, v_spend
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

  RETURN jsonb_build_object(
    'candidates', v_candidates,
    'scores', v_scores,
    'spend_cents', v_spend
  );
END;
$$;

REVOKE ALL ON FUNCTION public.claim_matching_batch(UUID, INTEGER)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_matching_batch(UUID, INTEGER) TO service_role;

CREATE OR REPLACE FUNCTION public.claim_matching_candidates(
  p_run_id UUID,
  p_limit INTEGER DEFAULT 5
)
RETURNS SETOF public.matching_run_candidates
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.matching_run_candidates
  SET
    state = CASE WHEN attempts >= 3 THEN 'failed' ELSE 'queued' END,
    error_message = 'Previous processing claim expired'
  WHERE run_id = p_run_id
    AND state = 'processing'
    AND updated_at < NOW() - INTERVAL '5 minutes';

  RETURN QUERY
  WITH target_dream AS (
    SELECT candidate.dream_id
    FROM public.matching_run_candidates candidate
    WHERE candidate.run_id = p_run_id
      AND candidate.state = 'queued'
      AND candidate.attempts < 3
    GROUP BY candidate.dream_id
    ORDER BY MAX(candidate.retrieval_score) DESC, candidate.dream_id
    LIMIT 1
  ),
  claimable AS (
    SELECT candidate.id
    FROM public.matching_run_candidates candidate
    JOIN target_dream ON target_dream.dream_id = candidate.dream_id
    WHERE candidate.run_id = p_run_id
      AND candidate.state = 'queued'
      AND candidate.attempts < 3
    ORDER BY candidate.retrieval_score DESC, candidate.id
    FOR UPDATE OF candidate SKIP LOCKED
    LIMIT LEAST(GREATEST(p_limit, 1), 10)
  )
  UPDATE public.matching_run_candidates candidate
  SET state = 'processing', attempts = candidate.attempts + 1
  FROM claimable
  WHERE candidate.id = claimable.id
  RETURNING candidate.*;
END;
$$;

REVOKE ALL ON FUNCTION public.claim_matching_candidates(UUID, INTEGER) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.claim_matching_candidates(UUID, INTEGER) TO service_role;
