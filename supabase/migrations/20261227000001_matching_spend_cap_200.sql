-- Raise the matching spend ceiling from $60 to $200 per run.
--
-- ai_budget_cents caps what one matching run may spend on model calls
-- (see 20261030000002_matching_run_spend). Rooms of 1,500 to 5,000 people
-- can pass $60 in a single run, which would stop matching part way. $200
-- covers a full 5,000-person room with headroom. The value stays a fixed
-- default that organizers cannot edit (guard_ai_budget_update).
--
-- Reversible: set the default back to 6000 and move rows at 20000 to 6000.

ALTER TABLE public.events
  ALTER COLUMN ai_budget_cents SET DEFAULT 20000;

-- Move events still on an earlier default. Any value a super admin set by
-- hand is left alone.
UPDATE public.events
SET ai_budget_cents = 20000
WHERE ai_budget_cents IN (2000, 6000);

COMMENT ON COLUMN public.events.ai_budget_cents IS
  'Matching spend ceiling per run in US cents, default 20000 ($200). Fixed default, not organizer-editable. The worker stops a run when its own spend reaches it.';
