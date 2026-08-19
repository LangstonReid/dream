-- ============================================================
-- Migration: Persist the "Generate Email" output on matches.
-- Spec I6 — first generation saves the subject + body; subsequent
-- views reuse the persisted copy and never regenerate.
-- ============================================================

ALTER TABLE public.matches
  ADD COLUMN IF NOT EXISTS generated_email_subject TEXT,
  ADD COLUMN IF NOT EXISTS generated_email_body    TEXT;
