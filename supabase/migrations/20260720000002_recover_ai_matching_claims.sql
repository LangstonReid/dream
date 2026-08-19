CREATE OR REPLACE FUNCTION public.claim_matching_candidates(
  p_run_id UUID,
  p_limit INTEGER DEFAULT 25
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
  WITH claimable AS (
    SELECT id
    FROM public.matching_run_candidates
    WHERE run_id = p_run_id
      AND state = 'queued'
      AND attempts < 3
    ORDER BY retrieval_score DESC, id
    FOR UPDATE SKIP LOCKED
    LIMIT LEAST(GREATEST(p_limit, 1), 25)
  )
  UPDATE public.matching_run_candidates candidate
  SET state = 'processing', attempts = attempts + 1
  FROM claimable
  WHERE candidate.id = claimable.id
  RETURNING candidate.*;
END;
$$;

REVOKE ALL ON FUNCTION public.claim_matching_candidates(UUID, INTEGER) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.claim_matching_candidates(UUID, INTEGER) TO service_role;
