-- ============================================================
-- Migration: Add event_id to email_log.
-- Enables per-event email dedup for the post-event summary (spec
-- M3). Mirrors the existing match_id column — nullable, cascades
-- to NULL on event deletion so the audit trail survives.
-- ============================================================

ALTER TABLE public.email_log
  ADD COLUMN IF NOT EXISTS event_id UUID
    REFERENCES public.events(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS email_log_event_id_idx
  ON public.email_log (event_id);
