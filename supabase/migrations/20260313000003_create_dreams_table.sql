-- ============================================================
-- Migration: Create dreams table (idempotent)
-- ============================================================

DROP TABLE IF EXISTS public.dreams CASCADE;

CREATE TABLE public.dreams (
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

CREATE INDEX dreams_event_id_idx  ON public.dreams (event_id);
CREATE INDEX dreams_user_id_idx   ON public.dreams (user_id);
CREATE INDEX dreams_tenant_id_idx ON public.dreams (tenant_id);

-- ── Row Level Security ───────────────────────────────────────

ALTER TABLE public.dreams ENABLE ROW LEVEL SECURITY;

-- Users can view dreams for any event (read access for attendees)
CREATE POLICY "Authenticated users can view dreams"
  ON public.dreams FOR SELECT
  TO authenticated
  USING (true);

-- Users can only insert their own dreams
CREATE POLICY "Users can create own dreams"
  ON public.dreams FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

-- Users can only update their own dreams
CREATE POLICY "Users can update own dreams"
  ON public.dreams FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- Users can only delete their own dreams
CREATE POLICY "Users can delete own dreams"
  ON public.dreams FOR DELETE
  TO authenticated
  USING (user_id = auth.uid());

-- Super admins get full access
CREATE POLICY "Super admin full access to dreams"
  ON public.dreams FOR ALL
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
