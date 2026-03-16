-- ============================================================
-- Migration: Create events table (idempotent)
-- ============================================================

-- Drop existing table if it exists (handles stale/partial schemas)
DROP TABLE IF EXISTS public.events CASCADE;

-- Create the events table with the full schema
CREATE TABLE public.events (
  id                        UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                 UUID,
  organizer_id              UUID        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name                      TEXT        NOT NULL,
  description               TEXT,
  category                  TEXT,
  attendee_cap              INTEGER,
  status                    TEXT        NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'active', 'archived')),
  stripe_payment_intent_id  TEXT,
  created_at                TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at                TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── Auto-update updated_at trigger ─────────────────────────

CREATE OR REPLACE FUNCTION public.set_events_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS events_updated_at ON public.events;
CREATE TRIGGER events_updated_at
  BEFORE UPDATE ON public.events
  FOR EACH ROW EXECUTE FUNCTION public.set_events_updated_at();

-- ── Row Level Security ──────────────────────────────────────

ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;

-- Organizers can SELECT their own events
CREATE POLICY "Organizer can view own events"
  ON public.events FOR SELECT
  TO authenticated
  USING (organizer_id = auth.uid());

-- Organizers can INSERT events they own
CREATE POLICY "Organizer can create events"
  ON public.events FOR INSERT
  TO authenticated
  WITH CHECK (organizer_id = auth.uid());

-- Organizers can UPDATE their own events
CREATE POLICY "Organizer can update own events"
  ON public.events FOR UPDATE
  TO authenticated
  USING (organizer_id = auth.uid())
  WITH CHECK (organizer_id = auth.uid());

-- Organizers can DELETE their own events
CREATE POLICY "Organizer can delete own events"
  ON public.events FOR DELETE
  TO authenticated
  USING (organizer_id = auth.uid());

-- Super admins get full access to all events
CREATE POLICY "Super admin full access to events"
  ON public.events FOR ALL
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
