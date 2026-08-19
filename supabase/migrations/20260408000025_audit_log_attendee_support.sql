-- ============================================================
-- Migration: Allow attendees to be tracked in activity_log and
-- email_log. Today both tables require user_id NOT NULL with an
-- FK to auth.users — but attendees are token-authed and have no
-- auth.users row. Drop NOT NULL, weaken the FK to ON DELETE SET
-- NULL, and add a parallel attendee_id column referencing
-- event_attendees. A CHECK constraint guarantees at least one
-- actor (user_id OR attendee_id) is always present.
-- ============================================================

-- ── activity_log ────────────────────────────────────────────────────────────

-- Allow log rows to outlive the event they reference. Without this, the
-- cascade on event delete would wipe the audit trail of the deletion itself.
ALTER TABLE public.activity_log
  ALTER COLUMN event_id DROP NOT NULL;

ALTER TABLE public.activity_log
  DROP CONSTRAINT IF EXISTS activity_log_event_id_fkey;

ALTER TABLE public.activity_log
  ADD CONSTRAINT activity_log_event_id_fkey
  FOREIGN KEY (event_id) REFERENCES public.events(id) ON DELETE SET NULL;

ALTER TABLE public.activity_log
  ALTER COLUMN user_id DROP NOT NULL;

ALTER TABLE public.activity_log
  DROP CONSTRAINT IF EXISTS activity_log_user_id_fkey;

ALTER TABLE public.activity_log
  ADD CONSTRAINT activity_log_user_id_fkey
  FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE public.activity_log
  ADD COLUMN IF NOT EXISTS attendee_id UUID
  REFERENCES public.event_attendees(id) ON DELETE CASCADE;

ALTER TABLE public.activity_log
  DROP CONSTRAINT IF EXISTS activity_log_actor_present;

ALTER TABLE public.activity_log
  ADD CONSTRAINT activity_log_actor_present
  CHECK (user_id IS NOT NULL OR attendee_id IS NOT NULL);

CREATE INDEX IF NOT EXISTS activity_log_attendee_id_idx
  ON public.activity_log (attendee_id);

-- Refresh INSERT policy so attendee-attributed rows are accepted. The service
-- role client bypasses RLS entirely, so this primarily documents intent.
DROP POLICY IF EXISTS "Authenticated users can insert activity" ON public.activity_log;
CREATE POLICY "Authenticated users can insert activity"
  ON public.activity_log FOR INSERT
  TO authenticated
  WITH CHECK (
    (user_id IS NOT NULL AND user_id = auth.uid())
    OR attendee_id IS NOT NULL
  );

-- ── email_log ───────────────────────────────────────────────────────────────

ALTER TABLE public.email_log
  ALTER COLUMN user_id DROP NOT NULL;

ALTER TABLE public.email_log
  DROP CONSTRAINT IF EXISTS email_log_user_id_fkey;

ALTER TABLE public.email_log
  ADD CONSTRAINT email_log_user_id_fkey
  FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE public.email_log
  ADD COLUMN IF NOT EXISTS attendee_id UUID
  REFERENCES public.event_attendees(id) ON DELETE SET NULL;

ALTER TABLE public.email_log
  DROP CONSTRAINT IF EXISTS email_log_recipient_present;

ALTER TABLE public.email_log
  ADD CONSTRAINT email_log_recipient_present
  CHECK (user_id IS NOT NULL OR attendee_id IS NOT NULL);

CREATE INDEX IF NOT EXISTS email_log_attendee_id_idx
  ON public.email_log (attendee_id);
