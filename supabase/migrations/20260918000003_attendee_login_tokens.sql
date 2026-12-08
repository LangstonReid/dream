-- Separate short-lived sign-in links from the attendee's session token.
--
-- Before: requesting a sign-in link overwrote the attendee's only token with a
-- 15-minute one, which signed them out everywhere and made the dashboard
-- expire 15 minutes after they clicked. It also let anyone who knew an email
-- rotate that person's credential.
--
-- After: a sign-in link carries `login_token`. Redeeming it issues a fresh
-- 30-day session token (the cookie) and clears the login token.

ALTER TABLE public.event_attendees
  ADD COLUMN IF NOT EXISTS login_token text,
  ADD COLUMN IF NOT EXISTS login_token_expires_at timestamptz;

CREATE UNIQUE INDEX IF NOT EXISTS event_attendees_login_token_uidx
  ON public.event_attendees (login_token) WHERE login_token IS NOT NULL;

CREATE INDEX IF NOT EXISTS event_attendees_event_email_idx
  ON public.event_attendees (event_id, lower(email));
