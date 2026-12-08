-- Organizer notification preferences. The account page's Notifications section.
--
-- notification_prefs holds one on/off flag per email an organizer can get:
--   onboarding   an attendee finishes onboarding
--   accepted     a match is accepted
--   suggestions  new suggested matches are ready (daily)
--   weekly       a weekly summary of their events
-- The defaults are the client's design: the first three on, weekly off.
--
-- notification_unsubscribe_token is the random, per-organizer value behind the
-- one-click unsubscribe link in these emails (RFC 8058). Like the attendee
-- token it is never shown anywhere else and does not carry an email address.
--
-- To undo: drop the three columns and the index.

ALTER TABLE public.users_profiles
  ADD COLUMN IF NOT EXISTS notification_prefs JSONB NOT NULL
    DEFAULT '{"onboarding": true, "accepted": true, "suggestions": true, "weekly": false}'::jsonb
    CHECK (jsonb_typeof(notification_prefs) = 'object'),
  ADD COLUMN IF NOT EXISTS notification_unsubscribe_token UUID NOT NULL
    DEFAULT gen_random_uuid();

CREATE UNIQUE INDEX IF NOT EXISTS users_profiles_notification_unsubscribe_token_key
  ON public.users_profiles (notification_unsubscribe_token);

-- Organizers change their own preferences, and only that column, through their
-- own session (20260918000002_security_hardening.sql limits profile updates to
-- named columns). The token is never writable.
GRANT UPDATE (notification_prefs) ON public.users_profiles TO authenticated;

-- The daily digest looks for suggestions waiting for review that are new.
CREATE INDEX IF NOT EXISTS match_suggestions_pending_created_idx
  ON public.match_suggestions (created_at)
  WHERE status = 'pending_review';
