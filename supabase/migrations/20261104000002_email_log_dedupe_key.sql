-- One organizer notification per recipient per thing it is about.
--
-- email_log already has a unique index that stops the same email going twice to
-- the same attendee for a match (20260918000002_security_hardening.sql). It
-- reads attendee_id as the recipient, so it cannot describe an email to an
-- organizer about an attendee: several organizers would collide on one row, and
-- the log would show the attendee as having been sent something.
--
-- dedupe_key names what an organizer email is about:
--   onboarding   the attendee who finished
--   accepted     the match and the attendee who accepted it
--   digest       the UTC day
--   weekly       the ISO week
-- With user_id and email_type it is unique for sent emails, so even two requests
-- at the same moment cannot both be recorded as sent. Emails that do not set it
-- are not affected.
--
-- To undo: drop the index and the column.

ALTER TABLE public.email_log
  ADD COLUMN IF NOT EXISTS dedupe_key TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS email_log_sent_once_per_key_uidx
  ON public.email_log (user_id, email_type, dedupe_key)
  WHERE status = 'sent' AND dedupe_key IS NOT NULL;
