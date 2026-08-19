-- Allow match_suggestions to reference event_attendees (not just auth users).
-- Mirrors the pattern from 20260330000017_add_attendee_ids_to_matches.sql.
-- Also adds a reasoning column to persist AI-generated match reasoning.

ALTER TABLE public.match_suggestions
  ALTER COLUMN user_a_id DROP NOT NULL,
  ALTER COLUMN user_b_id DROP NOT NULL,
  ADD COLUMN IF NOT EXISTS attendee_a_id UUID REFERENCES public.event_attendees(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS attendee_b_id UUID REFERENCES public.event_attendees(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS reasoning TEXT;

-- Index for lookups by attendee
CREATE INDEX IF NOT EXISTS match_suggestions_attendee_a_id_idx ON public.match_suggestions (attendee_a_id);
CREATE INDEX IF NOT EXISTS match_suggestions_attendee_b_id_idx ON public.match_suggestions (attendee_b_id);
