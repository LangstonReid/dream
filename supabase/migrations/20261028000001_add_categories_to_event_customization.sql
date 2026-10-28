-- Per-event category choices for Dreams and Gives (SRS 3.5, FR-CAT-2 to 4).
--
-- Stored beside the look and words so one Save publishes all three together and
-- attendees never see a mix of versions. The shape is
-- { showing: [...], giveShowing: [...], freeWrite: {...} }: each list holds the
-- chips an attendee sees, in order, with an optional renamed label and
-- description. A category that is not listed is hidden, never deleted: Dreams
-- and Gives already written under it keep their category.
--
-- An empty object means the platform defaults, so existing events and
-- organizers who change nothing are unaffected (FR-CAT-4).
--
-- To undo: restore the previous publish_event_customization from
-- 20261027000003 and drop the column.

ALTER TABLE public.event_customization
  ADD COLUMN IF NOT EXISTS categories JSONB NOT NULL DEFAULT '{}'::jsonb;

-- The publish function gains a categories argument as a new overload. The
-- four-argument version stays until the code that calls it is retired; drop it
-- in a later migration.
CREATE OR REPLACE FUNCTION public.publish_event_customization(
  p_event_id   UUID,
  p_look       JSONB,
  p_words      JSONB,
  p_categories JSONB,
  p_user_id    UUID
)
RETURNS INTEGER
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_version INTEGER;
BEGIN
  INSERT INTO public.event_customization AS c
    (event_id, look, words, categories, version, published_by, published_at)
  VALUES
    (p_event_id, p_look, p_words, p_categories, 1, p_user_id, NOW())
  ON CONFLICT (event_id) DO UPDATE
    SET look         = EXCLUDED.look,
        words        = EXCLUDED.words,
        categories   = EXCLUDED.categories,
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

REVOKE ALL ON FUNCTION public.publish_event_customization(UUID, JSONB, JSONB, JSONB, UUID)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.publish_event_customization(UUID, JSONB, JSONB, JSONB, UUID)
  TO service_role;
