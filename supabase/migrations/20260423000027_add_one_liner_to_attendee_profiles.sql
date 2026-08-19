-- ============================================================
-- Migration: Add one_liner field to attendee_profiles.
-- A short personal statement attendees can include on their
-- profile card alongside name, occupation, and personal link.
-- ============================================================

ALTER TABLE public.attendee_profiles
  ADD COLUMN IF NOT EXISTS one_liner TEXT;
