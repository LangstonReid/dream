ALTER TABLE public.events
  ALTER COLUMN ai_budget_cents SET DEFAULT 6000;

UPDATE public.events
SET ai_budget_cents = 6000
WHERE ai_budget_cents = 2000;
