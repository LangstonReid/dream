-- Review fixes for the matching work.
--
-- 1. Runs are created by the server only (FR-MAT-1, FR-MAT-2). The 20-ready gate
--    and the 2-runs-a-week limit live in matchingRunsService, so a policy that
--    let an event manager insert a run straight into the table walked around
--    both. The service now inserts with the admin client after its checks, and
--    the policy goes. Event managers can still read their runs.
-- 2. The per-run budget cannot be raised by the customer (FR-MAT-3). The events
--    update policy only checks ownership, so ai_budget_cents and ai_spend_cents
--    are guarded like ai_match_surfacing_threshold: a signed-in user who is not
--    a super admin cannot change them. The worker and the spend function run
--    without a signed-in user, so they pass.
-- 3. apply_match_balance is safe to run twice at once. Scoring runs several
--    batches in parallel and each can finish the run, so two balance passes for
--    one run can overlap. The run row is locked for the pass, and the run's
--    manual match list is replaced with an upsert.
--
-- To undo: recreate the insert policy from 20260720000001, drop the trigger and
-- function, and restore apply_match_balance from 20261030000004.

-- 1. No direct inserts into matching_runs.
DROP POLICY IF EXISTS "Event managers can create matching runs"
  ON public.matching_runs;

-- 2. Budget and spend are not the customer's to change.
CREATE OR REPLACE FUNCTION public.guard_ai_budget_update()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF (
      NEW.ai_budget_cents IS DISTINCT FROM OLD.ai_budget_cents
      OR NEW.ai_spend_cents IS DISTINCT FROM OLD.ai_spend_cents
    )
    -- No signed-in user means the server (service role, or a function the
    -- worker calls). A signed-in organizer always has an id.
    AND auth.uid() IS NOT NULL
    AND NOT EXISTS (
      SELECT 1
      FROM public.users_profiles
      WHERE id = auth.uid() AND user_role = 'super_admin'
    )
  THEN
    RAISE EXCEPTION 'Only super admins can change the matching budget or spend'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS guard_ai_budget_update ON public.events;
CREATE TRIGGER guard_ai_budget_update
  BEFORE UPDATE OF ai_budget_cents, ai_spend_cents ON public.events
  FOR EACH ROW EXECUTE FUNCTION public.guard_ai_budget_update();

-- 3. One balance pass per run at a time.
CREATE OR REPLACE FUNCTION public.apply_match_balance(
  p_event_id UUID,
  p_run_id UUID,
  p_suggestions JSONB,
  p_needs JSONB
)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  -- Serialize passes for this run. A second pass waits here until the first
  -- commits, then writes the same result over it.
  PERFORM 1 FROM public.matching_runs WHERE id = p_run_id FOR UPDATE;

  UPDATE public.match_suggestions s
  SET shown = r.shown,
      added_to_reach_minimum = r.added,
      is_mutual = r.mutual,
      band = r.band
  FROM jsonb_to_recordset(p_suggestions)
    AS r(id UUID, shown BOOLEAN, added BOOLEAN, mutual BOOLEAN, band TEXT)
  WHERE s.id = r.id
    AND s.event_id = p_event_id
    AND s.pair_state = 'pending';

  DELETE FROM public.matching_run_needs_manual_match
  WHERE run_id = p_run_id
    AND attendee_id NOT IN (
      SELECT n.attendee_id
      FROM jsonb_to_recordset(p_needs) AS n(attendee_id UUID, match_count INTEGER)
    );

  INSERT INTO public.matching_run_needs_manual_match (run_id, event_id, attendee_id, match_count)
  SELECT p_run_id, p_event_id, n.attendee_id, n.match_count
  FROM jsonb_to_recordset(p_needs) AS n(attendee_id UUID, match_count INTEGER)
  ON CONFLICT (run_id, attendee_id) DO UPDATE SET match_count = EXCLUDED.match_count;
END;
$$;
REVOKE ALL ON FUNCTION public.apply_match_balance(UUID, UUID, JSONB, JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.apply_match_balance(UUID, UUID, JSONB, JSONB) TO service_role;
