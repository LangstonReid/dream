-- Match balancing (SRS FR-MAT-4 and FR-MAT-7).
--
-- After a run finishes scoring, each person gets at most 7 matches and, where
-- possible, at least 3 (pulled from the next band down). Mutual pairs rank
-- first. Anyone still under 3 is listed per run as needing a manual match.
--
-- match_suggestions gets the fields the SRS names: band, whether the pair was
-- added to reach the minimum, and whether it is mutual. It also gets `shown`,
-- which says whether the organizer is asked to review the pair:
--   NULL  not balanced yet (rows from before this migration): shown when the
--         score reaches the event's strictness, as before
--   TRUE  shown
--   FALSE kept stored but not shown (over the 7 cap, or below strictness and
--         not needed to reach 3)
-- Accept and skip stay as they are: pair_state 'accepted' and 'denied'.
--
-- Additive only. To undo: drop the table, the function and the columns.

-- 1. One definition of "ready", shared by the gate and the manual-match list.
CREATE OR REPLACE FUNCTION public.list_ready_attendees(p_event_id UUID)
RETURNS TABLE (attendee_id UUID)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT a.id
  FROM public.event_attendees a
  WHERE a.event_id = p_event_id
    AND a.onboarding_completed
    AND a.email_verified
    AND EXISTS (SELECT 1 FROM public.dreams d WHERE d.attendee_id = a.id)
    AND EXISTS (SELECT 1 FROM public.gives g WHERE g.attendee_id = a.id);
$$;
REVOKE ALL ON FUNCTION public.list_ready_attendees(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.list_ready_attendees(UUID) TO service_role;

CREATE OR REPLACE FUNCTION public.count_ready_attendees(p_event_id UUID)
RETURNS INTEGER
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT COUNT(*)::INTEGER FROM public.list_ready_attendees(p_event_id);
$$;
REVOKE ALL ON FUNCTION public.count_ready_attendees(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.count_ready_attendees(UUID) TO service_role;

-- 2. Balancing fields on suggestions.
ALTER TABLE public.match_suggestions
  ADD COLUMN IF NOT EXISTS band TEXT
    CHECK (band IS NULL OR band IN ('excellent', 'strong', 'workable', 'borderline')),
  ADD COLUMN IF NOT EXISTS is_mutual BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS shown BOOLEAN,
  ADD COLUMN IF NOT EXISTS added_to_reach_minimum BOOLEAN NOT NULL DEFAULT FALSE;

COMMENT ON COLUMN public.match_suggestions.shown IS
  'NULL: not balanced yet, shown when the score reaches the strictness. TRUE: the organizer is asked to review it. FALSE: stored, not shown.';

-- 3. People still under 3 matches after a run, per run.
CREATE TABLE IF NOT EXISTS public.matching_run_needs_manual_match (
  run_id UUID NOT NULL REFERENCES public.matching_runs(id) ON DELETE CASCADE,
  event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  attendee_id UUID NOT NULL REFERENCES public.event_attendees(id) ON DELETE CASCADE,
  match_count SMALLINT NOT NULL CHECK (match_count >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (run_id, attendee_id)
);
CREATE INDEX IF NOT EXISTS matching_run_needs_manual_match_event_idx
  ON public.matching_run_needs_manual_match (event_id, run_id);

ALTER TABLE public.matching_run_needs_manual_match ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Event managers can view the manual match list"
  ON public.matching_run_needs_manual_match;
CREATE POLICY "Event managers can view the manual match list"
  ON public.matching_run_needs_manual_match FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.events e
      WHERE e.id = matching_run_needs_manual_match.event_id
        AND e.organizer_id = auth.uid()
    )
  );
-- Writes go through apply_match_balance with the service role.

-- 4. Save one balancing result in one transaction. Safe to run again: the
-- same input gives the same rows, and the run's list is replaced, not added to.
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

  DELETE FROM public.matching_run_needs_manual_match WHERE run_id = p_run_id;
  INSERT INTO public.matching_run_needs_manual_match (run_id, event_id, attendee_id, match_count)
  SELECT p_run_id, p_event_id, n.attendee_id, n.match_count
  FROM jsonb_to_recordset(p_needs) AS n(attendee_id UUID, match_count INTEGER);
END;
$$;
REVOKE ALL ON FUNCTION public.apply_match_balance(UUID, UUID, JSONB, JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.apply_match_balance(UUID, UUID, JSONB, JSONB) TO service_role;
