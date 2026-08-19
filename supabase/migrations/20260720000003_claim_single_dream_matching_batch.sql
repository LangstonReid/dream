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
    LIMIT LEAST(GREATEST(p_limit, 1), 5)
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
