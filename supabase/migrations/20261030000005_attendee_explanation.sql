-- Attendee explanation (SRS FR-MAT-8).
--
-- Each match shown to the organizer gets a second explanation, written for the
-- attendees: one or two plain sentences on what one person offered and what the
-- other asked for, and one thing to talk about. Both people read the same note,
-- so it is written about them by first name and never addresses "you".
--
-- The note is written after balancing, in a new run stage called 'explaining'.
-- It is stored on the suggestion and copied onto the match when the organizer
-- accepts, so the attendee screens read it from the match.
--
-- Additive: new columns, a wider status check, three functions. To undo: drop
-- the functions and columns, put the status check and the two partial indexes
-- back as they were in 20260720000001, and restore accept_ai_match_suggestion
-- and recover_stuck_matching_runs from 20260720000001 and 20260918000008.

-- 1. Where the note lives.
ALTER TABLE public.match_suggestions
  ADD COLUMN IF NOT EXISTS attendee_explanation TEXT,
  ADD COLUMN IF NOT EXISTS attendee_talking_point TEXT,
  ADD COLUMN IF NOT EXISTS explanation_claimed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS explanation_attempts SMALLINT NOT NULL DEFAULT 0;

ALTER TABLE public.matches
  ADD COLUMN IF NOT EXISTS attendee_explanation TEXT,
  ADD COLUMN IF NOT EXISTS attendee_talking_point TEXT;

COMMENT ON COLUMN public.match_suggestions.attendee_explanation IS
  'Plain note for both people on what was offered and what was asked (FR-MAT-8). Never addresses "you".';
COMMENT ON COLUMN public.match_suggestions.attendee_talking_point IS
  'One thing for the two people to talk about.';

-- 2. The run has a stage for writing the notes. It counts as active, so the
-- one-active-run rule, the sweeper and the stuck-run recovery all include it.
ALTER TABLE public.matching_runs
  DROP CONSTRAINT IF EXISTS matching_runs_status_check;
ALTER TABLE public.matching_runs
  ADD CONSTRAINT matching_runs_status_check
  CHECK (status IN ('queued', 'embedding', 'retrieving', 'scoring', 'explaining', 'completed', 'failed'));

DROP INDEX IF EXISTS public.matching_runs_one_active_event_uidx;
CREATE UNIQUE INDEX matching_runs_one_active_event_uidx
  ON public.matching_runs (event_id)
  WHERE status IN ('queued', 'embedding', 'retrieving', 'scoring', 'explaining');

DROP INDEX IF EXISTS public.matching_runs_worker_idx;
CREATE INDEX matching_runs_worker_idx
  ON public.matching_runs (status, updated_at)
  WHERE status IN ('queued', 'embedding', 'retrieving', 'scoring', 'explaining');

CREATE OR REPLACE FUNCTION public.recover_stuck_matching_runs(p_stale_minutes INTEGER DEFAULT 30)
RETURNS INTEGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_count INTEGER;
BEGIN
  WITH stuck AS (
    UPDATE public.matching_runs r
    SET retry_count = LEAST(r.retry_count + 1, 3),
        status = CASE WHEN r.retry_count + 1 >= 3 THEN 'failed' ELSE r.status END,
        completed_at = CASE WHEN r.retry_count + 1 >= 3 THEN NOW() ELSE NULL END,
        error_message = 'Run made no progress for ' || p_stale_minutes || ' minutes and was ' ||
                        CASE WHEN r.retry_count + 1 >= 3 THEN 'failed.' ELSE 'retried.' END
    WHERE r.status IN ('queued', 'embedding', 'retrieving', 'scoring', 'explaining')
      AND r.updated_at < NOW() - make_interval(mins => p_stale_minutes)
    RETURNING 1
  )
  SELECT COUNT(*) INTO v_count FROM stuck;
  RETURN v_count;
END;
$$;
REVOKE ALL ON FUNCTION public.recover_stuck_matching_runs(INTEGER) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.recover_stuck_matching_runs(INTEGER) TO service_role;

-- 3. Claim a batch of shown pairs that still need a note. Two workers never
-- take the same pair, a claim expires after 5 minutes, and a pair is tried at
-- most 3 times, so a retry never writes or pays for the same note twice.
CREATE OR REPLACE FUNCTION public.claim_explanation_batch(
  p_event_id UUID,
  p_limit INTEGER DEFAULT 8
)
RETURNS SETOF public.match_suggestions
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  WITH claimable AS (
    SELECT id
    FROM public.match_suggestions
    WHERE event_id = p_event_id
      AND pair_state = 'pending'
      AND shown IS TRUE
      AND attendee_explanation IS NULL
      AND explanation_attempts < 3
      AND (explanation_claimed_at IS NULL OR explanation_claimed_at < NOW() - INTERVAL '5 minutes')
    ORDER BY helpfulness_score DESC, id
    FOR UPDATE SKIP LOCKED
    LIMIT LEAST(GREATEST(p_limit, 1), 20)
  )
  UPDATE public.match_suggestions s
  SET explanation_claimed_at = NOW(),
      explanation_attempts = s.explanation_attempts + 1
  FROM claimable
  WHERE s.id = claimable.id
  RETURNING s.*;
END;
$$;
REVOKE ALL ON FUNCTION public.claim_explanation_batch(UUID, INTEGER) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.claim_explanation_batch(UUID, INTEGER) TO service_role;

-- Save the notes that were written, in one statement.
CREATE OR REPLACE FUNCTION public.save_attendee_explanations(p_items JSONB)
RETURNS VOID
LANGUAGE sql SECURITY DEFINER SET search_path = public
AS $$
  UPDATE public.match_suggestions s
  SET attendee_explanation = i.explanation,
      attendee_talking_point = i.talking_point,
      explanation_claimed_at = NULL
  FROM jsonb_to_recordset(p_items)
    AS i(id UUID, explanation TEXT, talking_point TEXT)
  WHERE s.id = i.id
    AND s.attendee_explanation IS NULL;
$$;
REVOKE ALL ON FUNCTION public.save_attendee_explanations(JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.save_attendee_explanations(JSONB) TO service_role;

-- Give claimed pairs back. With p_refund the attempt does not count, for a call
-- that failed before any note was written (a timeout, or the run's spend cap).
CREATE OR REPLACE FUNCTION public.release_explanation_claims(p_ids UUID[], p_refund BOOLEAN)
RETURNS VOID
LANGUAGE sql SECURITY DEFINER SET search_path = public
AS $$
  UPDATE public.match_suggestions
  SET explanation_claimed_at = NULL,
      explanation_attempts = CASE WHEN p_refund THEN GREATEST(explanation_attempts - 1, 0) ELSE explanation_attempts END
  WHERE id = ANY(p_ids)
    AND attendee_explanation IS NULL;
$$;
REVOKE ALL ON FUNCTION public.release_explanation_claims(UUID[], BOOLEAN) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.release_explanation_claims(UUID[], BOOLEAN) TO service_role;

-- 4. Accepting a suggestion carries the note onto the match. Same as
-- 20260720000001 apart from the two new columns on the match insert.
CREATE OR REPLACE FUNCTION public.accept_ai_match_suggestion(
  p_event_id UUID,
  p_suggestion_id UUID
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
  IF NOT public.can_manage_ai_event(p_event_id) THEN
    RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_suggestion
  FROM public.match_suggestions
  WHERE id = p_suggestion_id AND event_id = p_event_id
  FOR UPDATE;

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
    'accept', 'ai_accept', auth.uid()
  );

  RETURN v_match_id;
END;
$$;
