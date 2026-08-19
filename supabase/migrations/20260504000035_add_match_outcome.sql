-- Match outcome: attendee-reported result from follow-up email CTA
ALTER TABLE matches ADD COLUMN IF NOT EXISTS outcome_note TEXT;

-- Tracks when the 48h follow-up email was sent to prevent duplicates
ALTER TABLE matches ADD COLUMN IF NOT EXISTS followup_sent_at TIMESTAMPTZ;
