-- ============================================================
-- Migration: Add match_delivery_timing to events.
-- Controls when match notification emails are sent to attendees.
-- 'before_during' (default): immediate send as matches are approved,
--   functioning as infrastructure embedded in the event experience.
-- 'after': hold sends until the event_date has passed, then flush via
--   the existing match-reminders cron.
-- ============================================================

ALTER TABLE public.events
  ADD COLUMN IF NOT EXISTS match_delivery_timing TEXT NOT NULL DEFAULT 'before_during'
    CHECK (match_delivery_timing IN ('before_during', 'after'));
