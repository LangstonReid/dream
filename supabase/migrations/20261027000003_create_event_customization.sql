-- Organizer customization for the attendee pages: look (logo, colours, type)
-- and words (welcome text, headings, button labels). SRS 3.4, FR-CUS-1 and 3.
--
-- One row per event holds what attendees see. The organizer's edits stay in
-- their editor until they press Save, and Save calls publish_event_customization
-- below, so nothing unsaved is ever stored here and attendees only ever read
-- published values. An event with no row uses the Dream defaults.
--
-- The primary colour and the logo are also written to events.accent_color and
-- events.logo_url in the same call, because the email templates and the match
-- pages already read them there (FR-CUS-5).
--
-- To undo: drop the function and then the table, and recreate the cover-images
-- upload policy from 20260326000015 if it is wanted back (see the end).

CREATE TABLE IF NOT EXISTS public.event_customization (
  event_id     UUID PRIMARY KEY REFERENCES public.events(id) ON DELETE CASCADE,
  look         JSONB NOT NULL DEFAULT '{}'::jsonb,
  words        JSONB NOT NULL DEFAULT '{}'::jsonb,
  version      INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  published_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  published_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.event_customization ENABLE ROW LEVEL SECURITY;

-- Organizers read their own event's customization. Writes go through
-- publish_event_customization with the service role, after the API has
-- validated the payload, so there is deliberately no INSERT, UPDATE or DELETE
-- policy for signed-in users.
DROP POLICY IF EXISTS "Organizer can view own event customization"
  ON public.event_customization;
CREATE POLICY "Organizer can view own event customization"
  ON public.event_customization FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.events
      WHERE events.id = event_customization.event_id
        AND events.organizer_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Super admin full access to event customization"
  ON public.event_customization;
CREATE POLICY "Super admin full access to event customization"
  ON public.event_customization FOR ALL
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

CREATE OR REPLACE FUNCTION public.set_event_customization_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS event_customization_updated_at
  ON public.event_customization;
CREATE TRIGGER event_customization_updated_at
  BEFORE UPDATE ON public.event_customization
  FOR EACH ROW EXECUTE FUNCTION public.set_event_customization_updated_at();

-- Publishes one version: upserts the row, bumps the version, and mirrors the
-- primary colour and logo onto the event, all in one transaction so attendees
-- and emails never see two different versions.
CREATE OR REPLACE FUNCTION public.publish_event_customization(
  p_event_id UUID,
  p_look     JSONB,
  p_words    JSONB,
  p_user_id  UUID
)
RETURNS INTEGER
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_version INTEGER;
BEGIN
  INSERT INTO public.event_customization AS c
    (event_id, look, words, version, published_by, published_at)
  VALUES
    (p_event_id, p_look, p_words, 1, p_user_id, NOW())
  ON CONFLICT (event_id) DO UPDATE
    SET look         = EXCLUDED.look,
        words        = EXCLUDED.words,
        version      = c.version + 1,
        published_by = EXCLUDED.published_by,
        published_at = NOW()
  RETURNING version INTO v_version;

  UPDATE public.events
     SET accent_color = NULLIF(p_look ->> 'primary', ''),
         logo_url     = NULLIF(p_look ->> 'logoUrl', '')
   WHERE id = p_event_id;

  RETURN v_version;
END;
$$;

REVOKE ALL ON FUNCTION public.publish_event_customization(UUID, JSONB, JSONB, UUID)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.publish_event_customization(UUID, JSONB, JSONB, UUID)
  TO service_role;

-- Logos are uploaded by the server (POST /api/events/[id]/logo, service role)
-- after it has checked the file. The original bucket policy also let any
-- signed-in user insert objects straight from the browser, with any content
-- type, and the customization accepts any address under the bucket. Nothing in
-- the app uploads to cover-images from the browser, so the policy goes. Public
-- reads and the owner-scoped update and delete policies are unchanged.
DROP POLICY IF EXISTS "Authenticated users can upload cover images"
  ON storage.objects;
