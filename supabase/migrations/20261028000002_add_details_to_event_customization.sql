-- Event details saved from the Event setup editor (the Details tab).
--
-- Fields that already have a column on events (name, description, host name,
-- location, capacity) are written there, so the dashboard, emails and
-- attendee pages keep reading them from the same place. The fields the
-- editor adds (sub-name, type, virtual, timezone, reply link) have no column,
-- so they are kept in event_customization.details beside the look, words and
-- categories, and one Save still publishes everything together.
--
-- An empty details object means the event has none of the extras set.
--
-- To undo: restore the previous publish_event_customization from
-- 20261028000001 and drop the column.

ALTER TABLE public.event_customization
  ADD COLUMN IF NOT EXISTS details JSONB NOT NULL DEFAULT '{}'::jsonb;

DROP FUNCTION IF EXISTS public.publish_event_customization(UUID, JSONB, JSONB, JSONB, UUID);

CREATE OR REPLACE FUNCTION public.publish_event_customization(
  p_event_id   UUID,
  p_look       JSONB,
  p_words      JSONB,
  p_categories JSONB,
  p_details    JSONB,
  p_user_id    UUID
)
RETURNS INTEGER
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_version INTEGER;
  v_extras  JSONB := p_details - ARRAY['name', 'description', 'hostName', 'location', 'capacity'];
BEGIN
  INSERT INTO public.event_customization AS c
    (event_id, look, words, categories, details, version, published_by, published_at)
  VALUES
    (p_event_id, p_look, p_words, p_categories, v_extras, 1, p_user_id, NOW())
  ON CONFLICT (event_id) DO UPDATE
    SET look         = EXCLUDED.look,
        words        = EXCLUDED.words,
        categories   = EXCLUDED.categories,
        details      = EXCLUDED.details,
        version      = c.version + 1,
        published_by = EXCLUDED.published_by,
        published_at = NOW()
  RETURNING version INTO v_version;

  UPDATE public.events
     SET accent_color = NULLIF(p_look ->> 'primary', ''),
         logo_url     = NULLIF(p_look ->> 'logoUrl', ''),
         name         = COALESCE(NULLIF(btrim(p_details ->> 'name'), ''), name),
         description  = NULLIF(btrim(p_details ->> 'description'), ''),
         host_name    = NULLIF(btrim(p_details ->> 'hostName'), ''),
         location     = NULLIF(btrim(p_details ->> 'location'), ''),
         attendee_cap = NULLIF(p_details ->> 'capacity', '')::INTEGER
   WHERE id = p_event_id;

  RETURN v_version;
END;
$$;

REVOKE ALL ON FUNCTION public.publish_event_customization(UUID, JSONB, JSONB, JSONB, JSONB, UUID)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.publish_event_customization(UUID, JSONB, JSONB, JSONB, JSONB, UUID)
  TO service_role;
