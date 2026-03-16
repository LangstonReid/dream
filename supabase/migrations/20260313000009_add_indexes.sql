-- ============================================================
-- Migration: Add missing indexes on foreign keys and tenant_id
-- ============================================================

-- users_profiles
CREATE INDEX IF NOT EXISTS users_profiles_tenant_id_idx ON public.users_profiles (tenant_id);

-- events
CREATE INDEX IF NOT EXISTS events_organizer_id_idx ON public.events (organizer_id);
CREATE INDEX IF NOT EXISTS events_tenant_id_idx    ON public.events (tenant_id);

-- coupons (no FK columns, nothing to add)

-- dreams (already indexed in 20260313000003, listed here for completeness — IF NOT EXISTS is safe)
CREATE INDEX IF NOT EXISTS dreams_event_id_idx  ON public.dreams (event_id);
CREATE INDEX IF NOT EXISTS dreams_user_id_idx   ON public.dreams (user_id);
CREATE INDEX IF NOT EXISTS dreams_tenant_id_idx ON public.dreams (tenant_id);

-- gives
CREATE INDEX IF NOT EXISTS gives_event_id_idx  ON public.gives (event_id);
CREATE INDEX IF NOT EXISTS gives_user_id_idx   ON public.gives (user_id);
CREATE INDEX IF NOT EXISTS gives_tenant_id_idx ON public.gives (tenant_id);

-- matches
CREATE INDEX IF NOT EXISTS matches_event_id_idx  ON public.matches (event_id);
CREATE INDEX IF NOT EXISTS matches_user_a_id_idx ON public.matches (user_a_id);
CREATE INDEX IF NOT EXISTS matches_user_b_id_idx ON public.matches (user_b_id);
CREATE INDEX IF NOT EXISTS matches_tenant_id_idx ON public.matches (tenant_id);

-- match_suggestions
CREATE INDEX IF NOT EXISTS match_suggestions_event_id_idx  ON public.match_suggestions (event_id);
CREATE INDEX IF NOT EXISTS match_suggestions_user_a_id_idx ON public.match_suggestions (user_a_id);
CREATE INDEX IF NOT EXISTS match_suggestions_user_b_id_idx ON public.match_suggestions (user_b_id);

-- activity_log
CREATE INDEX IF NOT EXISTS activity_log_event_id_idx ON public.activity_log (event_id);
CREATE INDEX IF NOT EXISTS activity_log_user_id_idx  ON public.activity_log (user_id);

-- email_log
CREATE INDEX IF NOT EXISTS email_log_user_id_idx  ON public.email_log (user_id);
CREATE INDEX IF NOT EXISTS email_log_match_id_idx ON public.email_log (match_id);
