-- Add organizer-authored suggested gives to events table.
-- Shape: [{ "description": "...", "category": "..." }, ...] (max 3 items).
ALTER TABLE public.events
  ADD COLUMN IF NOT EXISTS suggested_gives JSONB DEFAULT NULL;
