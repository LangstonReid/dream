-- Organization members can see and manage their organization's events.
-- SRS 3.2, FR-ORG-2: "An organizer can belong to an organization and see only
-- that organization's events."
--
-- Until now every events policy, and every policy on the tables that hang off
-- an event, answered "did you create this event?" (events.organizer_id =
-- auth.uid()). From here they answer "do you belong to the event's
-- organization, or did you create it?". An organizer still sees nothing from
-- any other organization. The SRS gives members one role, organizer, so
-- members get the same access the creator has. Creating an event is unchanged:
-- you can only create one as yourself, inside your own organization.
--
-- Nothing changes for an organization with a single member: they created
-- every event, so they pass either test.
--
-- To undo: restore each policy and function from the migrations named in the
-- comments below (the creator-only versions), restore get_my_tenant_id() from
-- 20260401000021_enforce_tenant_rls.sql, then drop is_event_organizer() and the
-- organization_members_sync_tenant trigger.

-- ── 1. Helpers ───────────────────────────────────────────────────────────────

-- True when the signed-in user created the event or belongs to its
-- organization. SECURITY DEFINER so the policies below do not depend on the
-- caller's own access to events or organization_members.
CREATE OR REPLACE FUNCTION public.is_event_organizer(p_event_id UUID)
  RETURNS BOOLEAN
  STABLE SECURITY DEFINER
  SET search_path = public
  LANGUAGE sql AS $$
    SELECT EXISTS (
      SELECT 1 FROM public.events e
      WHERE e.id = p_event_id
        AND (
          e.organizer_id = auth.uid()
          OR public.is_organization_member(e.organization_id)
        )
    )
  $$;

-- The tenant checks in the existing policies now follow organization
-- membership. For every organizer today the answer is the same as before (their
-- organization id is their old tenant id). Anyone without a membership keeps
-- the old answer.
CREATE OR REPLACE FUNCTION public.get_my_tenant_id()
  RETURNS uuid
  STABLE SECURITY DEFINER
  SET search_path = public
  LANGUAGE sql AS $$
    SELECT COALESCE(
      (SELECT organization_id FROM public.organization_members
        WHERE user_id = auth.uid()),
      (SELECT COALESCE(tenant_id, id) FROM public.users_profiles
        WHERE id = auth.uid())
    )
  $$;

-- Keep the legacy users_profiles.tenant_id equal to the member's organization,
-- so the existing "same tenant" policies keep working when a member is added
-- to, or moved between, organizations.
CREATE OR REPLACE FUNCTION public.sync_member_tenant_id()
RETURNS trigger AS $$
BEGIN
  UPDATE public.users_profiles
  SET tenant_id = NEW.organization_id
  WHERE id = NEW.user_id AND tenant_id IS DISTINCT FROM NEW.organization_id;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS organization_members_sync_tenant
  ON public.organization_members;
CREATE TRIGGER organization_members_sync_tenant
  AFTER INSERT OR UPDATE OF organization_id ON public.organization_members
  FOR EACH ROW EXECUTE FUNCTION public.sync_member_tenant_id();

-- Same rule for the matching functions and tables, which already go through
-- one helper (20260720000001_revised_ai_matching_engine.sql).
CREATE OR REPLACE FUNCTION public.can_manage_ai_event(p_event_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.is_event_organizer(p_event_id)
    OR EXISTS (
      SELECT 1 FROM public.users_profiles up
      WHERE up.id = auth.uid() AND up.user_role = 'super_admin'
    );
$$;

-- Demographics summary (20260918000006): same body, with the organization test.
CREATE OR REPLACE FUNCTION public.event_demographics_summary(p_event_id uuid)
RETURNS TABLE (field text, value text, count bigint)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF NOT (
    public.is_event_organizer(p_event_id)
    OR EXISTS (SELECT 1 FROM public.users_profiles u WHERE u.id = auth.uid() AND u.user_role = 'super_admin')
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

-- ── 2. events (20260313000001) ───────────────────────────────────────────────
-- Create stays creator-only (20260401000021): you create events as yourself.

DROP POLICY IF EXISTS "Organizer can view own events" ON public.events;
CREATE POLICY "Organizer can view own events"
  ON public.events FOR SELECT TO authenticated
  USING (
    organizer_id = auth.uid()
    OR public.is_organization_member(organization_id)
  );

DROP POLICY IF EXISTS "Organizer can update own events" ON public.events;
CREATE POLICY "Organizer can update own events"
  ON public.events FOR UPDATE TO authenticated
  USING (
    organizer_id = auth.uid()
    OR public.is_organization_member(organization_id)
  )
  WITH CHECK (
    organizer_id = auth.uid()
    OR public.is_organization_member(organization_id)
  );

DROP POLICY IF EXISTS "Organizer can delete own events" ON public.events;
CREATE POLICY "Organizer can delete own events"
  ON public.events FOR DELETE TO authenticated
  USING (
    organizer_id = auth.uid()
    OR public.is_organization_member(organization_id)
  );

-- ── 3. event_attendees (20260316000010, 20260317000011, 20260401000021) ──────

DROP POLICY IF EXISTS "Organizer can view attendees" ON public.event_attendees;
CREATE POLICY "Organizer can view attendees"
  ON public.event_attendees FOR SELECT TO authenticated
  USING (public.is_event_organizer(event_id));

DROP POLICY IF EXISTS "Organizer can add attendees" ON public.event_attendees;
CREATE POLICY "Organizer can add attendees"
  ON public.event_attendees FOR INSERT TO authenticated
  WITH CHECK (
    tenant_id = public.get_my_tenant_id()
    AND public.is_event_organizer(event_id)
  );

DROP POLICY IF EXISTS "Organizer can update attendees" ON public.event_attendees;
CREATE POLICY "Organizer can update attendees"
  ON public.event_attendees FOR UPDATE TO authenticated
  USING (public.is_event_organizer(event_id))
  WITH CHECK (public.is_event_organizer(event_id));

DROP POLICY IF EXISTS "Organizer can delete attendees" ON public.event_attendees;
CREATE POLICY "Organizer can delete attendees"
  ON public.event_attendees FOR DELETE TO authenticated
  USING (public.is_event_organizer(event_id));

-- ── 4. dreams, gives, attendee_profiles (20260401000021, 20260317000012) ─────

DROP POLICY IF EXISTS "Users can view event dreams" ON public.dreams;
CREATE POLICY "Users can view event dreams"
  ON public.dreams FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_event_organizer(event_id));

DROP POLICY IF EXISTS "Users can view event gives" ON public.gives;
CREATE POLICY "Users can view event gives"
  ON public.gives FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_event_organizer(event_id));

DROP POLICY IF EXISTS "Organizer can view attendee profiles"
  ON public.attendee_profiles;
CREATE POLICY "Organizer can view attendee profiles"
  ON public.attendee_profiles FOR SELECT TO authenticated
  USING (public.is_event_organizer(event_id));

-- ── 5. matches (20260401000021, 20260330000018) ──────────────────────────────

DROP POLICY IF EXISTS "Users and organizers can view matches" ON public.matches;
CREATE POLICY "Users and organizers can view matches"
  ON public.matches FOR SELECT TO authenticated
  USING (
    tenant_id = public.get_my_tenant_id()
    AND (
      user_a_id = auth.uid()
      OR user_b_id = auth.uid()
      OR public.is_event_organizer(event_id)
    )
  );

DROP POLICY IF EXISTS "Organizers can create matches" ON public.matches;
CREATE POLICY "Organizers can create matches"
  ON public.matches FOR INSERT TO authenticated
  WITH CHECK (
    tenant_id = public.get_my_tenant_id()
    AND (
      public.is_event_organizer(event_id)
      OR EXISTS (
        SELECT 1 FROM public.users_profiles
        WHERE id = auth.uid() AND user_role = 'super_admin'
      )
    )
  );

DROP POLICY IF EXISTS "Users and organizers can update matches" ON public.matches;
CREATE POLICY "Users and organizers can update matches"
  ON public.matches FOR UPDATE TO authenticated
  USING (
    user_a_id = auth.uid()
    OR user_b_id = auth.uid()
    OR public.is_event_organizer(event_id)
  )
  WITH CHECK (
    user_a_id = auth.uid()
    OR user_b_id = auth.uid()
    OR public.is_event_organizer(event_id)
  );

-- ── 6. match_suggestions (20260313000006) ────────────────────────────────────

DROP POLICY IF EXISTS "Organizers can view match suggestions"
  ON public.match_suggestions;
CREATE POLICY "Organizers can view match suggestions"
  ON public.match_suggestions FOR SELECT TO authenticated
  USING (
    public.is_event_organizer(event_id)
    OR user_a_id = auth.uid()
    OR user_b_id = auth.uid()
  );

DROP POLICY IF EXISTS "Organizers can create match suggestions"
  ON public.match_suggestions;
CREATE POLICY "Organizers can create match suggestions"
  ON public.match_suggestions FOR INSERT TO authenticated
  WITH CHECK (
    public.is_event_organizer(event_id)
    OR EXISTS (
      SELECT 1 FROM public.users_profiles
      WHERE id = auth.uid() AND user_role = 'super_admin'
    )
  );

DROP POLICY IF EXISTS "Organizers can update match suggestions"
  ON public.match_suggestions;
CREATE POLICY "Organizers can update match suggestions"
  ON public.match_suggestions FOR UPDATE TO authenticated
  USING (public.is_event_organizer(event_id))
  WITH CHECK (public.is_event_organizer(event_id));

-- ── 7. activity_log, ai_usage_log, customization, manual-match list ──────────

DROP POLICY IF EXISTS "Organizers can view activity log" ON public.activity_log;
CREATE POLICY "Organizers can view activity log"
  ON public.activity_log FOR SELECT TO authenticated
  USING (
    public.is_event_organizer(event_id)
    OR EXISTS (
      SELECT 1 FROM public.users_profiles
      WHERE id = auth.uid() AND user_role = 'super_admin'
    )
  );

DROP POLICY IF EXISTS "Event managers can view ai usage" ON public.ai_usage_log;
CREATE POLICY "Event managers can view ai usage"
  ON public.ai_usage_log FOR SELECT
  USING (public.is_event_organizer(event_id));

DROP POLICY IF EXISTS "Organizer can view own event customization"
  ON public.event_customization;
CREATE POLICY "Organizer can view own event customization"
  ON public.event_customization FOR SELECT TO authenticated
  USING (public.is_event_organizer(event_id));

DROP POLICY IF EXISTS "Event managers can view the manual match list"
  ON public.matching_run_needs_manual_match;
CREATE POLICY "Event managers can view the manual match list"
  ON public.matching_run_needs_manual_match FOR SELECT
  USING (public.is_event_organizer(event_id));
