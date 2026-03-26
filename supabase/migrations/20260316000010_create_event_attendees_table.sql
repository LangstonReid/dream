-- ============================================================
-- Migration: Create event_attendees table (idempotent)
-- ============================================================

DROP TABLE IF EXISTS public.event_attendees CASCADE;

CREATE TABLE public.event_attendees (
  id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id   UUID        NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  tenant_id  UUID        NOT NULL,
  name       TEXT        NOT NULL,
  email      TEXT        NOT NULL,
  token      TEXT        NOT NULL UNIQUE,
  invited_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT event_attendees_unique_email_per_event UNIQUE (event_id, email)
);

-- ── Indexes ─────────────────────────────────────────────────

CREATE INDEX event_attendees_event_id_idx  ON public.event_attendees (event_id);
CREATE INDEX event_attendees_tenant_id_idx ON public.event_attendees (tenant_id);

-- ── Row Level Security ───────────────────────────────────────

ALTER TABLE public.event_attendees ENABLE ROW LEVEL SECURITY;

-- Organizer of the event can insert attendees
CREATE POLICY "Organizer can add attendees"
  ON public.event_attendees FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.events
      WHERE id = event_id AND organizer_id = auth.uid()
    )
  );

-- Organizer can view attendees for their events
CREATE POLICY "Organizer can view attendees"
  ON public.event_attendees FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.events
      WHERE id = event_id AND organizer_id = auth.uid()
    )
  );

-- Organizer can delete attendees
CREATE POLICY "Organizer can delete attendees"
  ON public.event_attendees FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.events
      WHERE id = event_id AND organizer_id = auth.uid()
    )
  );

-- Super admin full access
CREATE POLICY "Super admin full access to event_attendees"
  ON public.event_attendees FOR ALL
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
