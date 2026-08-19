-- ============================================================
-- Migration: Add phone to attendee_profiles.
-- Spec K1 — optional contact field so the attendee match card
-- can offer a "Copy Phone" action alongside "Copy Email" once
-- a match unlocks. Nullable; unset attendees just don't get the
-- Copy Phone button.
-- ============================================================

ALTER TABLE public.attendee_profiles
  ADD COLUMN IF NOT EXISTS phone TEXT;
