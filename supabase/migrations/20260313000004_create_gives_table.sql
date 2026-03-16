-- ============================================================
-- Migration: Create gives table (idempotent)
-- ============================================================

DROP TABLE IF EXISTS public.gives CASCADE;

CREATE TABLE public.gives (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  event_id    UUID        NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  tenant_id   UUID        NOT NULL,
  description TEXT        NOT NULL,
  category    TEXT,
  tags        TEXT[],
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── Indexes ─────────────────────────────────────────────────

CREATE INDEX gives_event_id_idx  ON public.gives (event_id);
CREATE INDEX gives_user_id_idx   ON public.gives (user_id);
CREATE INDEX gives_tenant_id_idx ON public.gives (tenant_id);

-- ── Row Level Security ───────────────────────────────────────

ALTER TABLE public.gives ENABLE ROW LEVEL SECURITY;

-- Users can view gives for any event (read access for attendees)
CREATE POLICY "Authenticated users can view gives"
  ON public.gives FOR SELECT
  TO authenticated
  USING (true);

-- Users can only insert their own gives
CREATE POLICY "Users can create own gives"
  ON public.gives FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

-- Users can only update their own gives
CREATE POLICY "Users can update own gives"
  ON public.gives FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- Users can only delete their own gives
CREATE POLICY "Users can delete own gives"
  ON public.gives FOR DELETE
  TO authenticated
  USING (user_id = auth.uid());

-- Super admins get full access
CREATE POLICY "Super admin full access to gives"
  ON public.gives FOR ALL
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
