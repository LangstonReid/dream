-- Run in the Supabase SQL editor (staging) after a matching run finishes.
-- Gives the numbers to record in docs/load-tests.md.
SELECT
  r.id,
  r.status,
  r.total_candidates,
  r.processed_candidates,
  r.persisted_candidates,
  r.surfaced_candidates,
  r.started_at,
  r.completed_at,
  EXTRACT(EPOCH FROM (r.completed_at - r.started_at))::int AS seconds,
  (SELECT count(*) FROM public.event_attendees a WHERE a.event_id = r.event_id AND a.onboarding_completed) AS attendees,
  (SELECT count(*) FROM public.matching_scores) AS cached_scores_total,
  (SELECT round(sum(cost_cents), 2) FROM public.ai_usage_log u WHERE u.run_id = r.id) AS run_cost_cents,
  e.ai_spend_cents,
  e.ai_budget_cents
FROM public.matching_runs r
JOIN public.events e ON e.id = r.event_id
ORDER BY r.created_at DESC
LIMIT 5;
