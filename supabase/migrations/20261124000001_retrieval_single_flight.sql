-- Only one retrieval runs for a run at a time.
--
-- The every-minute cron treats a run that has not changed for 30 seconds as
-- stalled and steps it again. Retrieval is one long statement and changes
-- nothing until it ends, so on a large event (1,000 attendees is 3,000 Dreams
-- searched against 3,000 Gives) the cron started a second retrieval on the
-- same run while the first was still working. The two competed for the same
-- rows, one was cancelled with "lock timeout", and after three of those the
-- run was marked failed.
--
-- The search itself moves to retrieve_matching_candidates_run, unchanged. The
-- name callers use now takes a lock for the run first. If another call holds
-- it, this one returns -1 at once and does nothing; the caller leaves the run
-- as it is and does not count a retry. The lock belongs to the transaction, so
-- it is released when the first call ends, however it ends.

ALTER FUNCTION public.retrieve_matching_candidates(UUID, UUID, INTEGER)
  RENAME TO retrieve_matching_candidates_run;

REVOKE ALL ON FUNCTION public.retrieve_matching_candidates_run(UUID, UUID, INTEGER)
  FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.retrieve_matching_candidates(
  p_run_id UUID,
  p_event_id UUID,
  p_per_dream INTEGER DEFAULT 5
)
RETURNS INTEGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, extensions
  SET statement_timeout = '300s'
AS $$
BEGIN
  IF NOT pg_try_advisory_xact_lock(
    hashtextextended('retrieve_matching_candidates:' || p_run_id::text, 0)
  ) THEN
    RETURN -1;
  END IF;
  RETURN public.retrieve_matching_candidates_run(p_run_id, p_event_id, p_per_dream);
END;
$$;

REVOKE ALL ON FUNCTION public.retrieve_matching_candidates(UUID, UUID, INTEGER)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.retrieve_matching_candidates(UUID, UUID, INTEGER)
  TO service_role;
