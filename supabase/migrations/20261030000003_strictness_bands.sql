-- Strictness bands (SRS FR-MAT-6).
--
-- The Matching tab stores a strictness (strict, balanced, relaxed) but nothing
-- read it: suggestions were filtered by events.ai_match_surfacing_threshold,
-- which only a super admin could change. Strictness now sets that threshold
-- when the organizer publishes, so the matcher and the suggestions list keep
-- reading one number:
--
--   strict   (strictest, the default)  75 and above
--   balanced (middle)                  60 and above
--   relaxed  (loosest)                 50 and above
--
-- The same numbers live in STRICTNESS_SCORE in lib/organizer/setup-defaults.ts;
-- strictness.test.ts fails if the two drift apart. Scoring is unchanged and
-- scores from 50 up are already stored, so moving to a looser band shows
-- stored suggestions without a new run.
--
-- Events that have not published a strictness keep their threshold. Events
-- created from now on still default to 75, the strictest band.
--
-- To undo: restore the guard and publish function from 20260720000001 and
-- 20261028000003, and put the check back to BETWEEN 51 AND 100.

-- 1. The loosest band is 50, so the allowed range starts there.
ALTER TABLE public.events
  DROP CONSTRAINT IF EXISTS events_ai_match_surfacing_threshold_check;
ALTER TABLE public.events
  ADD CONSTRAINT events_ai_match_surfacing_threshold_check
  CHECK (ai_match_surfacing_threshold BETWEEN 50 AND 100);

-- 2. The guard still refuses everyone but a super admin, except the publish
-- function below, which sets a transaction-local flag for its one UPDATE.
CREATE OR REPLACE FUNCTION public.guard_ai_match_threshold_update()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.ai_match_surfacing_threshold IS DISTINCT FROM OLD.ai_match_surfacing_threshold
    AND current_setting('dream.threshold_from_strictness', true) IS DISTINCT FROM 'on'
    AND NOT EXISTS (
      SELECT 1
      FROM public.users_profiles
      WHERE id = auth.uid() AND user_role = 'super_admin'
    )
  THEN
    RAISE EXCEPTION 'Only super admins can update the AI match surfacing threshold'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

-- 3. Publishing also sets the threshold from the published strictness. Same
-- signature as 20261028000003; the only changes are the flag and the last
-- column of the events UPDATE.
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
