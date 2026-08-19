-- ============================================================
-- Migration: Add why_sentence to matches.
-- Cached one-sentence, human-tone explanation of why a pair was
-- matched — shown on the attendee's match card (spec H2).
-- Populated lazily by /api/event/[eventId]/matches/[matchId]/why
-- the first time an attendee views the match.
-- ============================================================

ALTER TABLE public.matches
  ADD COLUMN IF NOT EXISTS why_sentence TEXT;
