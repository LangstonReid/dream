-- Lower the matching spend ceiling from $200 to $50 per run.
--
-- ai_budget_cents caps what one matching run may spend on model calls
-- (see 20261030000002_matching_run_spend). Measured runs cost about $3.54 at
-- 300 people and $6.84 at 1,000 (docs/load-tests.md), so $50 leaves headroom
-- at those sizes. Rooms near 5,000 have not been measured and may reach it.
-- The value stays a fixed default that organizers cannot edit
-- (guard_ai_budget_update).
--
-- Reversible: set the default back to 20000 and move rows at 5000 to 20000.

ALTER TABLE public.events
  ALTER COLUMN ai_budget_cents SET DEFAULT 5000;

-- Move events still on an earlier default. Any value a super admin set by
-- hand is left alone.
UPDATE public.events
SET ai_budget_cents = 5000
WHERE ai_budget_cents IN (2000, 6000, 20000);

COMMENT ON COLUMN public.events.ai_budget_cents IS
  'Matching spend ceiling per run in US cents, default 5000 ($50). Fixed default, not organizer-editable. The worker stops a run when its own spend reaches it.';
