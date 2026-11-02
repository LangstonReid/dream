-- Matching readiness (SRS FR-MAT-1, FR-MAT-2).
--
-- 1. count_ready_attendees: how many attendees of an event are ready to be
--    matched. Ready means: finished onboarding, proved their email, and
--    submitted at least one Dream and one Give. A typed address nobody has
--    proved (email_verified = false) is pending and does not count, the same
--    rule the matcher already applies when it loads an event's entries.
-- 2. An index for the rolling 7 day completed-run lookup.

CREATE OR REPLACE FUNCTION public.count_ready_attendees(p_event_id UUID)
RETURNS INTEGER
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT COUNT(*)::INTEGER
  FROM public.event_attendees a
  WHERE a.event_id = p_event_id
    AND a.onboarding_completed
    AND a.email_verified
    AND EXISTS (SELECT 1 FROM public.dreams d WHERE d.attendee_id = a.id)
    AND EXISTS (SELECT 1 FROM public.gives g WHERE g.attendee_id = a.id);
$$;
REVOKE ALL ON FUNCTION public.count_ready_attendees(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.count_ready_attendees(UUID) TO service_role;

CREATE INDEX IF NOT EXISTS matching_runs_event_completed_idx
  ON public.matching_runs (event_id, completed_at DESC)
  WHERE status = 'completed';
