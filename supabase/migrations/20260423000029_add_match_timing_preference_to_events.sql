-- ============================================================
-- Migration: Add match_timing_preference to events.
-- Spec G1 — data-collection-only field captured on event creation.
-- The organizer's answer has no effect on attendee UI, matching
-- logic, or email triggers. Stored only for internal analytics.
-- Distinct from match_delivery_timing (which DOES drive send logic).
-- ============================================================

ALTER TABLE public.events
  ADD COLUMN IF NOT EXISTS match_timing_preference TEXT
    CHECK (
      match_timing_preference IS NULL
      OR match_timing_preference IN ('before', 'during', 'after', 'anytime')
    );
