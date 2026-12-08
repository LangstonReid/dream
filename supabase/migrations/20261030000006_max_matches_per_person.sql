-- The organizer's limit on matches per person (SRS FR-MAT-4).
--
-- The Matching tab already asks for "Maximum matches per attendee", but nothing
-- read it. The SRS sets 7 as the most a person gets and 3 as the fewest to aim
-- for, so the box now runs from 3 to 7 and the matcher uses what the organizer
-- chose. Like the strictness, it is saved onto the event when they publish, so
-- the matcher reads one place.
--
-- Events keep the SRS maximum of 7 until their organizer saves. An organizer who
-- saved the old default of 3 gets 3 from their next save on.
--
-- Additive: one column and a replaced function with the same signature. To undo:
-- drop the column and restore publish_event_customization from
-- 20261030000003_strictness_bands.sql.

ALTER TABLE public.events
  ADD COLUMN IF NOT EXISTS ai_max_matches_per_person SMALLINT NOT NULL DEFAULT 7
    CHECK (ai_max_matches_per_person BETWEEN 3 AND 7);

COMMENT ON COLUMN public.events.ai_max_matches_per_person IS
  'Most matches one person gets in this event, 3 to 7. Set from the Matching tab when the organizer publishes.';

-- Same as 20261030000003 apart from the last column of the events UPDATE. The
-- strictness mapping (75, 60, 50) is unchanged and strictness.test.ts still
-- checks it against setup-defaults.ts.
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

  PERFORM set_config('dream.threshold_from_strictness', 'on', true);

  UPDATE public.events
     SET accent_color = NULLIF(p_look ->> 'primary', ''),
         logo_url     = NULLIF(p_look ->> 'logoUrl', ''),
         name         = COALESCE(NULLIF(btrim(p_details ->> 'name'), ''), name),
         description  = NULLIF(btrim(p_details ->> 'description'), ''),
         host_name    = NULLIF(btrim(p_details ->> 'hostName'), ''),
         location     = NULLIF(btrim(p_details ->> 'location'), ''),
         attendee_cap = NULLIF(p_details ->> 'capacity', '')::INTEGER,
         ai_match_surfacing_threshold = CASE p_matching ->> 'strictness'
           WHEN 'strict'   THEN 75
           WHEN 'balanced' THEN 60
           WHEN 'relaxed'  THEN 50
           ELSE ai_match_surfacing_threshold
         END,
         ai_max_matches_per_person = CASE
           WHEN (p_matching ->> 'maxPerAttendee') ~ '^[0-9]+$'
             THEN LEAST(7, GREATEST(3, (p_matching ->> 'maxPerAttendee')::INTEGER))
           ELSE ai_max_matches_per_person
         END
   WHERE id = p_event_id;

  PERFORM set_config('dream.threshold_from_strictness', 'off', true);

  RETURN v_version;
END;
$$;

REVOKE ALL ON FUNCTION public.publish_event_customization(UUID, JSONB, JSONB, JSONB, JSONB, JSONB, JSONB, UUID)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.publish_event_customization(UUID, JSONB, JSONB, JSONB, JSONB, JSONB, JSONB, UUID)
  TO service_role;
