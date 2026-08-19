-- ============================================================
-- Migration: Add 'unlocked' to match state machine
-- ============================================================
-- Adds the 'unlocked' status that represents a match where the
-- receiver has accepted and contact info is now revealed.
-- Backfills any existing 'accepted' rows that already have
-- unlocked_at set (today's code sets unlocked_at as a side effect
-- of accept, so these are functionally already unlocked).

ALTER TABLE public.matches DROP CONSTRAINT IF EXISTS matches_status_check;

ALTER TABLE public.matches ADD CONSTRAINT matches_status_check
  CHECK (status IN ('pending', 'notified', 'accepted', 'unlocked', 'declined', 'deleted'));

UPDATE public.matches
   SET status = 'unlocked'
 WHERE status = 'accepted'
   AND unlocked_at IS NOT NULL;
