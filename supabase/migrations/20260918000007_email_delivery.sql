-- Email delivery: organizer voice, opt-out, bounces, unsubscribe tokens.
--
-- Invite and onboarding emails are sent in the organizer's voice. Attendees
-- can opt out of lifecycle mail with one click (RFC 8058) and bounced or
-- complained addresses are suppressed automatically from the Resend webhook.

ALTER TABLE public.events
  ADD COLUMN IF NOT EXISTS sender_name text,
  ADD COLUMN IF NOT EXISTS reply_to text;

COMMENT ON COLUMN public.events.sender_name IS
  'Display name used as the From name on invite and onboarding emails. Falls back to host_name, then the organizer profile name.';
COMMENT ON COLUMN public.events.reply_to IS
  'Reply-To address on invite and onboarding emails. Falls back to the organizer''s account email.';

ALTER TABLE public.event_attendees
  ADD COLUMN IF NOT EXISTS email_opt_out_at timestamptz,
  ADD COLUMN IF NOT EXISTS email_bounced_at timestamptz,
  ADD COLUMN IF NOT EXISTS unsubscribe_token uuid NOT NULL DEFAULT gen_random_uuid();

CREATE UNIQUE INDEX IF NOT EXISTS event_attendees_unsubscribe_token_key
  ON public.event_attendees (unsubscribe_token);

CREATE INDEX IF NOT EXISTS event_attendees_lower_email_idx
  ON public.event_attendees (lower(email));

COMMENT ON COLUMN public.event_attendees.email_opt_out_at IS
  'Set when the attendee unsubscribes. Lifecycle emails (matches, reminders, follow-ups, chat) stop. Sign-in links still send.';
COMMENT ON COLUMN public.event_attendees.email_bounced_at IS
  'Set by the Resend webhook on a hard bounce or complaint. No email of any kind is sent to this row afterwards.';

-- Provider message ids let the webhook tie a bounce back to a log row.
ALTER TABLE public.email_log
  ADD COLUMN IF NOT EXISTS provider_message_id text,
  ADD COLUMN IF NOT EXISTS error text;

CREATE INDEX IF NOT EXISTS email_log_provider_message_id_idx
  ON public.email_log (provider_message_id)
  WHERE provider_message_id IS NOT NULL;
