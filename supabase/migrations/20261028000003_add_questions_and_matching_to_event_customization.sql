-- The Questions and Matching tabs of the Event setup editor.
--
-- Stored as the editor holds them, so one Save publishes them with the rest.
-- Nothing reads these yet: the onboarding and the matching run will use them
-- as they are brought across. An empty object means the defaults, so existing
-- events are unaffected.
--
-- questions: how many Dreams and Gives to ask, phone and link fields, the
--   optional block, and the warm-up and "who's here" steps.
-- matching: strictness, matches per attendee, timing, auto-notify and whether
--   attendees may decline.
--
-- To undo: restore the previous publish_event_customization from
-- 20261028000002 and drop the two columns.

ALTER TABLE public.event_customization
  ADD COLUMN IF NOT EXISTS questions JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS matching  JSONB NOT NULL DEFAULT '{}'::jsonb;

DROP FUNCTION IF EXISTS public.publish_event_customization(UUID, JSONB, JSONB, JSONB, JSONB, UUID);

CREATE OR REPLACE FUNCTION public.publish_event_customization(
  p_event_id   UUID,
  p_look       JSONB,
  p_words      JSONB,
  p_categories JSONB,
  p_details    JSONB,
  p_questions  JSONB,
  p_matching   JSONB,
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
    (event_id, look, words, categories, details, questions, matching, version, published_by, published_at)
  VALUES
    (p_event_id, p_look, p_words, p_categories, v_extras, p_questions, p_matching, 1, p_user_id, NOW())
  ON CONFLICT (event_id) DO UPDATE
    SET look         = EXCLUDED.look,
        words        = EXCLUDED.words,
        categories   = EXCLUDED.categories,
        details      = EXCLUDED.details,
        questions    = EXCLUDED.questions,
        matching     = EXCLUDED.matching,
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

REVOKE ALL ON FUNCTION public.publish_event_customization(UUID, JSONB, JSONB, JSONB, JSONB, JSONB, JSONB, UUID)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.publish_event_customization(UUID, JSONB, JSONB, JSONB, JSONB, JSONB, JSONB, UUID)
  TO service_role;
