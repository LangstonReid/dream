-- ============================================================
-- Migration: Add logo_url to events.
-- Spec J1 — optional custom logo uploaded per event. Rendered on
-- attendee-facing pages only; organizer surfaces always show the
-- standard Dream wordmark. Nullable; defaults to NULL which triggers
-- the Dream-default fallback in the UI.
-- ============================================================

ALTER TABLE public.events
  ADD COLUMN IF NOT EXISTS logo_url TEXT;
