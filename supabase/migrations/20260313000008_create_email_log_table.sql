-- ============================================================
-- Migration: Create email_log table (idempotent)
-- ============================================================

DROP TABLE IF EXISTS public.email_log CASCADE;

CREATE TABLE public.email_log (
  id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  match_id   UUID        REFERENCES public.matches(id) ON DELETE SET NULL,
  email_type TEXT        NOT NULL,
  sent_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  status     TEXT        NOT NULL
);

-- ── Indexes ─────────────────────────────────────────────────

CREATE INDEX email_log_user_id_idx  ON public.email_log (user_id);
CREATE INDEX email_log_match_id_idx ON public.email_log (match_id);

-- ── Row Level Security ───────────────────────────────────────

ALTER TABLE public.email_log ENABLE ROW LEVEL SECURITY;

-- Users can view their own email logs
CREATE POLICY "Users can view own email logs"
  ON public.email_log FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

-- Super admins get full access
CREATE POLICY "Super admin full access to email log"
  ON public.email_log FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.users_profiles
      WHERE id = auth.uid() AND user_role = 'super_admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.users_profiles
      WHERE id = auth.uid() AND user_role = 'super_admin'
    )
  );
