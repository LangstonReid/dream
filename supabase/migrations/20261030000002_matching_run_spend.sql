-- Per run matching budget (SRS FR-MAT-3) and a spend record on every run
-- (FR-MAT-10).
--
-- Before this migration ai_budget_cents capped the event's lifetime spend, so
-- a second run could be blocked by the first. The cap now applies to each run:
-- matching_runs.spend_cents holds what one run has spent, and the worker stops
-- that run when it reaches events.ai_budget_cents. events.ai_spend_cents stays
-- as the event's lifetime total for reporting.
--
-- Additive only: one new column, a backfill, and a replaced function with the
-- same signature and return shape.

ALTER TABLE public.matching_runs
  ADD COLUMN IF NOT EXISTS spend_cents NUMERIC(10, 4) NOT NULL DEFAULT 0 CHECK (spend_cents >= 0);

COMMENT ON COLUMN public.matching_runs.spend_cents IS
  'Exact model spend of this run in US cents, summed from ai_usage_log. The run stops when it reaches events.ai_budget_cents.';

-- Runs that already finished: take their spend from the usage log.
UPDATE public.matching_runs r
SET spend_cents = u.total
FROM (
  SELECT run_id, SUM(cost_cents) AS total
  FROM public.ai_usage_log
  WHERE run_id IS NOT NULL
  GROUP BY run_id
) u
WHERE r.id = u.run_id;

COMMENT ON COLUMN public.events.ai_budget_cents IS
  'Matching spend ceiling per run in US cents. Fixed default, not organizer-editable. The worker stops a run when its own spend reaches it.';

-- Same signature and return shape as before. spend_cents in the result is now
-- the run's spend (rounded up to whole cents) when a run id is given, and the
-- event's lifetime spend when it is not (embeddings written at onboarding have
-- no run). The usage row and the event's lifetime total are written as before.
CREATE OR REPLACE FUNCTION public.record_ai_spend(
  p_event_id UUID,
  p_run_id UUID,
  p_purpose TEXT,
  p_model TEXT,
  p_input_tokens INTEGER,
  p_output_tokens INTEGER,
  p_cost_cents NUMERIC
)
RETURNS TABLE (spend_cents INTEGER, budget_cents INTEGER)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
#variable_conflict use_column
BEGIN
  INSERT INTO public.ai_usage_log (event_id, run_id, purpose, model, input_tokens, output_tokens, cost_cents)
  VALUES (p_event_id, p_run_id, p_purpose, p_model, p_input_tokens, p_output_tokens, p_cost_cents);

  UPDATE public.events e
  SET ai_spend_cents = e.ai_spend_cents + CEIL(p_cost_cents)::INTEGER
  WHERE e.id = p_event_id;

  IF p_run_id IS NOT NULL THEN
    RETURN QUERY
    UPDATE public.matching_runs r
    SET spend_cents = r.spend_cents + p_cost_cents
    FROM public.events e
    WHERE r.id = p_run_id
      AND r.event_id = p_event_id
      AND e.id = r.event_id
    RETURNING CEIL(r.spend_cents)::INTEGER, e.ai_budget_cents;
  ELSE
    RETURN QUERY
    SELECT e.ai_spend_cents, e.ai_budget_cents
    FROM public.events e
    WHERE e.id = p_event_id;
  END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.record_ai_spend(UUID, UUID, TEXT, TEXT, INTEGER, INTEGER, NUMERIC) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_ai_spend(UUID, UUID, TEXT, TEXT, INTEGER, INTEGER, NUMERIC) TO service_role;
