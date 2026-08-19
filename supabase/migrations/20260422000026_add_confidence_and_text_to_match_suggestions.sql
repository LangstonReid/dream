-- ============================================================
-- Migration: Extend match_suggestions to persist AI confidence
-- and the exact give/dream text the AI considered.
-- This lets the Generate Matches tab render untruncated text
-- and a likelihood percentage on each suggestion card.
-- ============================================================

ALTER TABLE public.match_suggestions
  ADD COLUMN IF NOT EXISTS confidence INT
    CHECK (confidence IS NULL OR (confidence >= 0 AND confidence <= 100)),
  ADD COLUMN IF NOT EXISTS give_description  TEXT,
  ADD COLUMN IF NOT EXISTS dream_description TEXT;
