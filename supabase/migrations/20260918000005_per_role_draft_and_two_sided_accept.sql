-- 1. Per-role message drafts. `draft_text` held whichever side asked first
--    ("Hi Bob, I can offer...") and was served to both, so the second person
--    was handed a message written in the other person's voice.
ALTER TABLE public.matches
  ADD COLUMN IF NOT EXISTS giver_draft_text text,
  ADD COLUMN IF NOT EXISTS receiver_draft_text text;

-- 2. Two-sided acceptance. The product promise is that contact details are
--    shared only after both people accept. The state machine chained
--    accepted -> unlocked on one acceptance. Record each side's acceptance and
--    unlock only when both are present.
ALTER TABLE public.matches
  ADD COLUMN IF NOT EXISTS accepted_by_a_at timestamptz,
  ADD COLUMN IF NOT EXISTS accepted_by_b_at timestamptz;

-- Existing unlocked matches were unlocked under the old rule. Treat them as
-- accepted by both so nothing that is already introduced regresses.
UPDATE public.matches
SET accepted_by_a_at = COALESCE(accepted_by_a_at, unlocked_at, responded_at, created_at),
    accepted_by_b_at = COALESCE(accepted_by_b_at, unlocked_at, responded_at, created_at)
WHERE status = 'unlocked';
