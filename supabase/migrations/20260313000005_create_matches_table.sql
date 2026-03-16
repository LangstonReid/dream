-- ============================================================
-- Migration: Create matches table (idempotent)
-- ============================================================

DROP TABLE IF EXISTS public.matches CASCADE;

CREATE TABLE public.matches (
  id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id     UUID        NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  tenant_id    UUID        NOT NULL,
  user_a_id    UUID        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  user_b_id    UUID        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  direction    TEXT        NOT NULL
    CHECK (direction IN ('a_gives_b', 'b_gives_a')),
  status       TEXT        NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'notified', 'accepted', 'declined', 'deleted')),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  notified_at  TIMESTAMPTZ,
  responded_at TIMESTAMPTZ,
  unlocked_at  TIMESTAMPTZ
);

-- ── Indexes ─────────────────────────────────────────────────

CREATE INDEX matches_event_id_idx  ON public.matches (event_id);
CREATE INDEX matches_user_a_id_idx ON public.matches (user_a_id);
CREATE INDEX matches_user_b_id_idx ON public.matches (user_b_id);
CREATE INDEX matches_tenant_id_idx ON public.matches (tenant_id);

-- ── Row Level Security ───────────────────────────────────────

ALTER TABLE public.matches ENABLE ROW LEVEL SECURITY;

-- Users involved in a match can view it
CREATE POLICY "Users can view own matches"
  ON public.matches FOR SELECT
  TO authenticated
  USING (user_a_id = auth.uid() OR user_b_id = auth.uid());

-- Only event organizers (via events RLS) or super_admin can create matches
CREATE POLICY "Organizers can create matches"
  ON public.matches FOR INSERT
  TO authenticated
  WITH CHECK (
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

-- Users can update their own matches (e.g. accept/decline)
CREATE POLICY "Users can update own matches"
  ON public.matches FOR UPDATE
  TO authenticated
  USING (user_a_id = auth.uid() OR user_b_id = auth.uid())
  WITH CHECK (user_a_id = auth.uid() OR user_b_id = auth.uid());

-- Super admins get full access
CREATE POLICY "Super admin full access to matches"
  ON public.matches FOR ALL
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
