-- Demographics: race, age, location. All optional, never shown per person.
--
-- attendee_profiles carried race, age_range, and region, readable per person
-- by the organizer through the profile SELECT policy, with no stated purpose
-- and no consent copy. Decision (Langston, September 18, 2026): keep race,
-- age, and location, all optional, and show organizers totals for the room
-- only. The matcher ignores these unless an event explicitly opts in, and
-- that switch is not exposed in the UI.
--
-- The three columns move to their own table with no organizer policy at all.
-- Organizers read counts through an RPC that suppresses small buckets.

CREATE TABLE IF NOT EXISTS public.attendee_demographics (
  attendee_id uuid PRIMARY KEY REFERENCES public.event_attendees(id) ON DELETE CASCADE,
  event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  race text,
  age text,
  location text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS attendee_demographics_event_id_idx ON public.attendee_demographics (event_id);

ALTER TABLE public.attendee_demographics ENABLE ROW LEVEL SECURITY;
-- No policies for anon or authenticated: only the service-role client reads
-- or writes rows, on behalf of the attendee, and only through the RPC below
-- for organizers. Super admins keep their usual access.
CREATE POLICY "Super admin full access to attendee_demographics" ON public.attendee_demographics
  FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.users_profiles WHERE id = auth.uid() AND user_role = 'super_admin'));

-- Move existing answers, then drop the per-person columns.
INSERT INTO public.attendee_demographics (attendee_id, event_id, race, age, location)
SELECT attendee_id, event_id, race, age_range, region
FROM public.attendee_profiles
WHERE race IS NOT NULL OR age_range IS NOT NULL OR region IS NOT NULL
ON CONFLICT (attendee_id) DO NOTHING;

ALTER TABLE public.attendee_profiles
  DROP COLUMN IF EXISTS race,
  DROP COLUMN IF EXISTS age_range,
  DROP COLUMN IF EXISTS region;

-- Off by default and not exposed in any UI. A later product decision, with
-- consent copy, may turn it on per event.
ALTER TABLE public.events
  ADD COLUMN IF NOT EXISTS demographics_in_matching boolean NOT NULL DEFAULT false;

-- Aggregate view for organizers. Buckets under 5 people collapse into
-- "Other" so a small room cannot be reverse-engineered.
CREATE OR REPLACE FUNCTION public.event_demographics_summary(p_event_id uuid)
RETURNS TABLE (field text, value text, count bigint)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.events e
    WHERE e.id = p_event_id
      AND (e.organizer_id = auth.uid()
           OR EXISTS (SELECT 1 FROM public.users_profiles u WHERE u.id = auth.uid() AND u.user_role = 'super_admin'))
  ) THEN
    RAISE EXCEPTION 'not allowed';
  END IF;

  RETURN QUERY
  WITH answers AS (
    SELECT 'race'::text AS field, NULLIF(race, '') AS value FROM public.attendee_demographics WHERE event_id = p_event_id
    UNION ALL
    SELECT 'age', NULLIF(age, '') FROM public.attendee_demographics WHERE event_id = p_event_id
    UNION ALL
    SELECT 'location', NULLIF(location, '') FROM public.attendee_demographics WHERE event_id = p_event_id
  ),
  counted AS (
    SELECT a.field, COALESCE(a.value, 'Not answered') AS value, count(*) AS n
    FROM answers a
    GROUP BY a.field, COALESCE(a.value, 'Not answered')
  )
  SELECT c.field,
         CASE WHEN c.n < 5 AND c.value <> 'Not answered' THEN 'Other' ELSE c.value END AS value,
         sum(c.n)::bigint AS count
  FROM counted c
  GROUP BY c.field, CASE WHEN c.n < 5 AND c.value <> 'Not answered' THEN 'Other' ELSE c.value END
  ORDER BY 1, 3 DESC;
END;
$$;

REVOKE ALL ON FUNCTION public.event_demographics_summary(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.event_demographics_summary(uuid) TO authenticated;
