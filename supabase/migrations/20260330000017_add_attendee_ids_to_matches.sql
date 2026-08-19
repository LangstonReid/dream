-- Allow matches to be created between event attendees (not just auth users).
-- Mirrors the pattern from 20260317000012_attendee_onboarding_schema.sql which
-- added attendee_id alongside user_id in dreams/gives.

ALTER TABLE public.matches
  ALTER COLUMN user_a_id DROP NOT NULL,
  ALTER COLUMN user_b_id DROP NOT NULL,
  ADD COLUMN IF NOT EXISTS attendee_a_id UUID REFERENCES public.event_attendees(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS attendee_b_id UUID REFERENCES public.event_attendees(id) ON DELETE CASCADE;
