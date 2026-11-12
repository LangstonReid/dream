-- Accept many suggestions as a background job.
--
-- "Accept all" used to be a loop in the organizer's browser: one request per
-- suggestion, each sending its own emails, and it stopped when the page closed.
-- A job lives in the database instead. The server works through it in chunks
-- (an immediate pass after the click, then the every-minute cron), so closing
-- the page changes nothing, and the page reads the progress back from here.

CREATE TABLE IF NOT EXISTS public.bulk_accept_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  created_by UUID NOT NULL,
  status TEXT NOT NULL DEFAULT 'queued'
    CHECK (status IN ('queued', 'accepting', 'emailing', 'completed', 'failed')),
  -- The suggestions to accept, in order. `accept_cursor` is how far the
  -- accepting stage has got; `notify_cursor` is the same over `match_ids`.
  suggestion_ids UUID[] NOT NULL,
  accept_cursor INTEGER NOT NULL DEFAULT 0,
  match_ids UUID[] NOT NULL DEFAULT '{}',
  notify_cursor INTEGER NOT NULL DEFAULT 0,
  total INTEGER NOT NULL,
  accepted INTEGER NOT NULL DEFAULT 0,
  failed INTEGER NOT NULL DEFAULT 0,
  notified INTEGER NOT NULL DEFAULT 0,
  unsent INTEGER NOT NULL DEFAULT 0,
  error_message TEXT,
  -- One worker at a time: a worker takes the job by setting this ahead.
  locked_until TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ
);

COMMENT ON TABLE public.bulk_accept_jobs IS
  'Background "accept many suggestions" jobs. Written only by the server with the service role; organizers can read their own events'' jobs.';

-- At most one unfinished job per event, so two clicks never run twice.
CREATE UNIQUE INDEX IF NOT EXISTS bulk_accept_jobs_one_active_per_event
  ON public.bulk_accept_jobs (event_id)
  WHERE status IN ('queued', 'accepting', 'emailing');

CREATE INDEX IF NOT EXISTS bulk_accept_jobs_event_created_idx
  ON public.bulk_accept_jobs (event_id, created_at DESC);

ALTER TABLE public.bulk_accept_jobs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Event managers can view bulk accept jobs" ON public.bulk_accept_jobs;
CREATE POLICY "Event managers can view bulk accept jobs"
  ON public.bulk_accept_jobs FOR SELECT
  USING (public.can_manage_ai_event(event_id));
-- No insert, update or delete policy: only the service role writes.

-- The accept step for one suggestion, for the job worker. Same rules and the
-- same writes as accept_ai_match_suggestion, with two differences:
--   - it has no caller check, because the worker has no organizer session. The
--     route that creates the job has already checked the organizer, and only
--     the service role may run this;
--   - running it again for a suggestion it already accepted returns that match
--     instead of raising, so a chunk that was cut short can simply be repeated.
CREATE OR REPLACE FUNCTION public.accept_ai_match_suggestion_for_job(
  p_event_id UUID,
  p_suggestion_id UUID,
  p_actor_id UUID
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_suggestion public.match_suggestions%ROWTYPE;
  v_event public.events%ROWTYPE;
  v_give public.gives%ROWTYPE;
  v_dream public.dreams%ROWTYPE;
  v_match_id UUID;
BEGIN
  SELECT * INTO v_suggestion
  FROM public.match_suggestions
  WHERE id = p_suggestion_id AND event_id = p_event_id
  FOR UPDATE;

  IF FOUND AND v_suggestion.pair_state = 'accepted' THEN
    SELECT id INTO v_match_id
    FROM public.matches
    WHERE event_id = p_event_id
      AND give_id = v_suggestion.give_id
      AND dream_id = v_suggestion.dream_id
      AND status <> 'deleted'
    ORDER BY created_at DESC
    LIMIT 1;
    IF v_match_id IS NOT NULL THEN
      RETURN v_match_id;
    END IF;
  END IF;

  IF NOT FOUND OR v_suggestion.pair_state <> 'pending'
    OR v_suggestion.give_id IS NULL OR v_suggestion.dream_id IS NULL
  THEN
    RAISE EXCEPTION 'Suggestion is missing or already reviewed' USING ERRCODE = 'P0002';
  END IF;

  SELECT * INTO v_event FROM public.events WHERE id = p_event_id;
  SELECT * INTO v_give FROM public.gives
    WHERE id = v_suggestion.give_id AND event_id = p_event_id;
  SELECT * INTO v_dream FROM public.dreams
    WHERE id = v_suggestion.dream_id AND event_id = p_event_id;

  IF v_give.id IS NULL OR v_dream.id IS NULL
    OR v_give.attendee_id IS NULL OR v_dream.attendee_id IS NULL
    OR v_give.attendee_id = v_dream.attendee_id
  THEN
    RAISE EXCEPTION 'Invalid exact Dream and Give pair' USING ERRCODE = '23514';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.matches
    WHERE event_id = p_event_id
      AND give_id = v_give.id
      AND dream_id = v_dream.id
      AND status <> 'deleted'
  ) THEN
    RAISE EXCEPTION 'An active match already exists for this pair' USING ERRCODE = '23505';
  END IF;

  INSERT INTO public.matches (
    event_id,
    tenant_id,
    attendee_a_id,
    attendee_b_id,
    direction,
    status,
    give_id,
    dream_id,
    attendee_explanation,
    attendee_talking_point
  ) VALUES (
    p_event_id,
    v_event.tenant_id,
    v_give.attendee_id,
    v_dream.attendee_id,
    'a_gives_b',
    'pending',
    v_give.id,
    v_dream.id,
    v_suggestion.attendee_explanation,
    v_suggestion.attendee_talking_point
  ) RETURNING id INTO v_match_id;

  UPDATE public.match_suggestions
  SET pair_state = 'accepted', status = 'approved'
  WHERE id = v_suggestion.id;

  INSERT INTO public.matching_feedback_logs (
    event_id, dream_id, give_id, dream_text, give_text, ai_score,
    triggering_lens, action, source, actor_id
  ) VALUES (
    p_event_id, v_dream.id, v_give.id, v_dream.description, v_give.description,
    v_suggestion.helpfulness_score, v_suggestion.triggering_lens,
    'accept', 'ai_accept', p_actor_id
  );

  RETURN v_match_id;
END;
$$;

-- New functions are granted to anon and authenticated by default, and revoking
-- from PUBLIC does not remove those. Revoke each, then grant the service role.
REVOKE ALL ON FUNCTION public.accept_ai_match_suggestion_for_job(UUID, UUID, UUID)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.accept_ai_match_suggestion_for_job(UUID, UUID, UUID)
  TO service_role;
