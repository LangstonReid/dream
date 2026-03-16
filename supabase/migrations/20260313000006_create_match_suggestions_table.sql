-- ============================================================
-- Migration: Create match_suggestions table (idempotent)
-- ============================================================

DROP TABLE IF EXISTS public.match_suggestions CASCADE;

CREATE TABLE public.match_suggestions (
  id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id   UUID        NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  user_a_id  UUID        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  user_b_id  UUID        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  status     TEXT        NOT NULL DEFAULT 'pending_review'
    CHECK (status IN ('pending_review', 'approved', 'rejected')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── Indexes ─────────────────────────────────────────────────

CREATE INDEX match_suggestions_event_id_idx  ON public.match_suggestions (event_id);
CREATE INDEX match_suggestions_user_a_id_idx ON public.match_suggestions (user_a_id);
CREATE INDEX match_suggestions_user_b_id_idx ON public.match_suggestions (user_b_id);

-- ── Row Level Security ───────────────────────────────────────

ALTER TABLE public.match_suggestions ENABLE ROW LEVEL SECURITY;

-- Event organizers can view suggestions for their events
CREATE POLICY "Organizers can view match suggestions"
  ON public.match_suggestions FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.events
      WHERE id = event_id AND organizer_id = auth.uid()
    )
    OR user_a_id = auth.uid()
    OR user_b_id = auth.uid()
  );

-- Only super_admin or event organizer can insert suggestions
CREATE POLICY "Organizers can create match suggestions"
  ON public.match_suggestions FOR INSERT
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

-- Event organizers can update suggestion status (approve/reject)
CREATE POLICY "Organizers can update match suggestions"
  ON public.match_suggestions FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.events
      WHERE id = event_id AND organizer_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.events
      WHERE id = event_id AND organizer_id = auth.uid()
    )
  );

-- Super admins get full access
CREATE POLICY "Super admin full access to match suggestions"
  ON public.match_suggestions FOR ALL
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
