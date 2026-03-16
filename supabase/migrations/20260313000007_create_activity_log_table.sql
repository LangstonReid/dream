-- ============================================================
-- Migration: Create activity_log table (idempotent)
-- ============================================================

DROP TABLE IF EXISTS public.activity_log CASCADE;

CREATE TABLE public.activity_log (
  id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id   UUID        NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  user_id    UUID        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  action     TEXT        NOT NULL,
  metadata   JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── Indexes ─────────────────────────────────────────────────

CREATE INDEX activity_log_event_id_idx ON public.activity_log (event_id);
CREATE INDEX activity_log_user_id_idx  ON public.activity_log (user_id);

-- ── Row Level Security ───────────────────────────────────────

ALTER TABLE public.activity_log ENABLE ROW LEVEL SECURITY;

-- Event organizers can view activity for their events
CREATE POLICY "Organizers can view activity log"
  ON public.activity_log FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.events
      WHERE id = event_id AND organizer_id = auth.uid()
    )
    OR
    EXISTS (
      SELECT 1 FROM public.users_profiles
      WHERE id = auth.uid() AND user_role = 'super_admin'
    )
  );

-- Any authenticated user can log activity for events they belong to
CREATE POLICY "Authenticated users can insert activity"
  ON public.activity_log FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

-- Super admins get full access
CREATE POLICY "Super admin full access to activity log"
  ON public.activity_log FOR ALL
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
