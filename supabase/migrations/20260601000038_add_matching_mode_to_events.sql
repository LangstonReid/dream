-- Add matching mode to events table.
-- 'ongoing' = community matching (continuous), 'pre_event' = time-bounded event matching.
ALTER TABLE public.events
  ADD COLUMN IF NOT EXISTS matching_mode TEXT NOT NULL DEFAULT 'pre_event';
