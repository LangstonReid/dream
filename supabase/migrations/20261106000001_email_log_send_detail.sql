-- Per-message send detail on email_log (FR-EML-4).
--
-- The log already records status, provider message id and the error text. The
-- load test also has to report who a failed send was for, how many tries it
-- took and why it failed, so the rows gain:
--   to_email    the address the message was sent to
--   attempts    tries made, including the first
--   error_code  short reason: rate_limited, provider_error, rejected,
--               send_failed, daily_cap_reached
-- All three are nullable, so existing rows and callers are unaffected.
--
-- To undo: drop the three columns and the index.

ALTER TABLE public.email_log
  ADD COLUMN IF NOT EXISTS to_email TEXT,
  ADD COLUMN IF NOT EXISTS attempts INTEGER,
  ADD COLUMN IF NOT EXISTS error_code TEXT;

-- The per-event log and the daily cap count both filter by event and day.
CREATE INDEX IF NOT EXISTS email_log_event_sent_at_idx
  ON public.email_log (event_id, sent_at DESC)
  WHERE event_id IS NOT NULL;
