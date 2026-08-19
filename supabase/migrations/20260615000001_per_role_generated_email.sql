ALTER TABLE public.matches
  ADD COLUMN IF NOT EXISTS giver_email_subject TEXT,
  ADD COLUMN IF NOT EXISTS giver_email_body TEXT,
  ADD COLUMN IF NOT EXISTS receiver_email_subject TEXT,
  ADD COLUMN IF NOT EXISTS receiver_email_body TEXT;
