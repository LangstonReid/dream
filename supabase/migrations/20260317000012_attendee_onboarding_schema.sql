-- ─── 1. attendee_profiles table ─────────────────────────────────────────────
CREATE TABLE public.attendee_profiles (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  attendee_id   UUID NOT NULL UNIQUE REFERENCES public.event_attendees(id) ON DELETE CASCADE,
  event_id      UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  full_name     TEXT NOT NULL,
  occupation    TEXT NOT NULL,
  photo_url     TEXT,
  personal_link TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.attendee_profiles ENABLE ROW LEVEL SECURITY;

-- Organizer can read profiles for their events
CREATE POLICY "Organizer can view attendee profiles"
  ON public.attendee_profiles FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.events
      WHERE id = event_id AND organizer_id = auth.uid()
    )
  );

-- ─── 2. dreams — make user_id nullable, add attendee_id ────────────────────
ALTER TABLE public.dreams
  ALTER COLUMN user_id DROP NOT NULL,
  ADD COLUMN attendee_id UUID REFERENCES public.event_attendees(id) ON DELETE CASCADE;

-- ─── 3. gives — make user_id nullable, add attendee_id ─────────────────────
ALTER TABLE public.gives
  ALTER COLUMN user_id DROP NOT NULL,
  ADD COLUMN attendee_id UUID REFERENCES public.event_attendees(id) ON DELETE CASCADE;
