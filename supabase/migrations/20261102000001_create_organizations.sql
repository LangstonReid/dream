-- Organizations. SRS 3.2, FR-ORG-1, FR-ORG-2 and FR-ORG-5.
--
-- Until now an organizer was their own "tenant": users_profiles.tenant_id is a
-- bare UUID (set to the organizer's own id) copied onto events and their child
-- rows, with no table behind it. This migration gives that id a home.
--
--   organizations         one row per organization.
--   organization_members  organizer to organization.
--   events.organization_id  every event belongs to one organization.
--
-- The organization id is the existing tenant id, so nothing that already reads
-- tenant_id or get_my_tenant_id() changes, and no existing row is rewritten.
-- Every organizer starts as the only member of an organization with their own
-- id. Who else may join an organization, and what members may edit, is not
-- decided in the SRS, so no policy here widens access: events keep their
-- creator-only row policies.
--
-- New organizers get an organization from handle_new_user(), and a new event
-- takes its organization from its organizer in a BEFORE INSERT trigger, so the
-- existing insert paths keep working unchanged.
--
-- To undo: drop the events trigger and column, restore handle_new_user() from
-- 20261027000001_google_users_are_attendees.sql, then drop the two tables and
-- ensure_organization_for_user(). The tenant ids on the other tables are not
-- touched by this file.

-- ── 1. Tables ────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.organizations (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name       TEXT NOT NULL CHECK (char_length(name) BETWEEN 1 AND 120),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.organization_members (
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  user_id         UUID NOT NULL REFERENCES public.users_profiles(id) ON DELETE CASCADE,
  role            TEXT NOT NULL DEFAULT 'owner' CHECK (role IN ('owner', 'member')),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (organization_id, user_id)
);

-- An organizer belongs to one organization (FR-ORG-2). Drop this index if the
-- client later allows several; nothing else assumes it.
CREATE UNIQUE INDEX IF NOT EXISTS organization_members_user_id_key
  ON public.organization_members (user_id);

CREATE OR REPLACE FUNCTION public.set_organizations_updated_at()
RETURNS trigger AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS organizations_updated_at ON public.organizations;
CREATE TRIGGER organizations_updated_at
  BEFORE UPDATE ON public.organizations
  FOR EACH ROW EXECUTE FUNCTION public.set_organizations_updated_at();

-- ── 2. Row level security ────────────────────────────────────────────────────
-- Members can read their own organization and its member list. All writes go
-- through the service role or SECURITY DEFINER functions, so there is no
-- INSERT, UPDATE or DELETE policy for signed-in users.

ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organization_members ENABLE ROW LEVEL SECURITY;

-- Helper so the policies below do not read organization_members through its
-- own policy (which would recurse).
CREATE OR REPLACE FUNCTION public.is_organization_member(p_organization_id UUID)
  RETURNS BOOLEAN
  STABLE SECURITY DEFINER
  SET search_path = public
  LANGUAGE sql AS $$
    SELECT EXISTS (
      SELECT 1 FROM public.organization_members
      WHERE organization_id = p_organization_id AND user_id = auth.uid()
    )
  $$;

DROP POLICY IF EXISTS "Members can view own organization" ON public.organizations;
CREATE POLICY "Members can view own organization"
  ON public.organizations FOR SELECT TO authenticated
  USING (public.is_organization_member(id));

DROP POLICY IF EXISTS "Members can view own organization members"
  ON public.organization_members;
CREATE POLICY "Members can view own organization members"
  ON public.organization_members FOR SELECT TO authenticated
  USING (public.is_organization_member(organization_id));

DROP POLICY IF EXISTS "Super admin full access to organizations"
  ON public.organizations;
CREATE POLICY "Super admin full access to organizations"
  ON public.organizations FOR ALL TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.users_profiles
    WHERE id = auth.uid() AND user_role = 'super_admin'
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.users_profiles
    WHERE id = auth.uid() AND user_role = 'super_admin'
  ));

DROP POLICY IF EXISTS "Super admin full access to organization members"
  ON public.organization_members;
CREATE POLICY "Super admin full access to organization members"
  ON public.organization_members FOR ALL TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.users_profiles
    WHERE id = auth.uid() AND user_role = 'super_admin'
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.users_profiles
    WHERE id = auth.uid() AND user_role = 'super_admin'
  ));

-- ── 3. ensure_organization_for_user ──────────────────────────────────────────
-- Gives an organizer an organization if they have none, and returns its id.
-- The organization id is the organizer's existing tenant id (their own id when
-- they have none), which is what keeps every tenant_id reference valid.
-- Safe to call repeatedly. Server side only: not granted to signed-in users.

CREATE OR REPLACE FUNCTION public.ensure_organization_for_user(p_user_id UUID)
  RETURNS UUID
  SECURITY DEFINER
  SET search_path = public
  LANGUAGE plpgsql AS $$
DECLARE
  v_org_id UUID;
  v_name   TEXT;
BEGIN
  SELECT organization_id INTO v_org_id
  FROM public.organization_members
  WHERE user_id = p_user_id;
  IF FOUND THEN
    RETURN v_org_id;
  END IF;

  SELECT COALESCE(tenant_id, id),
         LEFT(COALESCE(NULLIF(BTRIM(name), ''), NULLIF(split_part(email, '@', 1), ''), 'Organization'), 120)
  INTO v_org_id, v_name
  FROM public.users_profiles
  WHERE id = p_user_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'No organizer profile for user %', p_user_id;
  END IF;

  INSERT INTO public.organizations (id, name)
  VALUES (v_org_id, v_name)
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.organization_members (organization_id, user_id, role)
  VALUES (v_org_id, p_user_id, 'owner')
  ON CONFLICT DO NOTHING;

  UPDATE public.users_profiles
  SET tenant_id = v_org_id
  WHERE id = p_user_id AND tenant_id IS NULL;

  RETURN v_org_id;
END;
$$;

REVOKE ALL ON FUNCTION public.ensure_organization_for_user(UUID)
  FROM PUBLIC, anon, authenticated;

-- ── 4. New organizers get an organization ────────────────────────────────────
-- Same body as 20261027000001 plus the organization call. Attendees and
-- Google sign-ups still get no organizer profile, so no organization either.

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger AS $$
BEGIN
  IF NEW.raw_user_meta_data->>'kind' = 'attendee' THEN
    RETURN NEW;
  END IF;
  IF COALESCE(NEW.raw_app_meta_data->>'provider', 'email') <> 'email' THEN
    RETURN NEW;
  END IF;
  INSERT INTO public.users_profiles (id, email, name, photo_url)
  VALUES (
    NEW.id,
    NEW.email,
    NEW.raw_user_meta_data->>'name',
    NEW.raw_user_meta_data->>'photo_url'
  )
  ON CONFLICT (id) DO NOTHING;
  PERFORM public.ensure_organization_for_user(NEW.id);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- ── 5. Backfill existing organizers (FR-ORG-5) ───────────────────────────────
-- One organization per existing organizer (or per shared tenant id), the
-- organizer as its member. Attendee-only accounts have no users_profiles row,
-- so they are not touched.

SELECT public.ensure_organization_for_user(id)
FROM public.users_profiles;

-- ── 6. events.organization_id ────────────────────────────────────────────────

ALTER TABLE public.events
  ADD COLUMN IF NOT EXISTS organization_id UUID
  REFERENCES public.organizations(id) ON DELETE RESTRICT;

UPDATE public.events e
SET organization_id = m.organization_id
FROM public.organization_members m
WHERE m.user_id = e.organizer_id
  AND e.organization_id IS NULL;

CREATE INDEX IF NOT EXISTS events_organization_id_idx
  ON public.events (organization_id);

-- New events take the organizer's organization, creating it if the organizer
-- somehow has none. An explicit organization_id is kept as given.
CREATE OR REPLACE FUNCTION public.set_event_organization()
RETURNS trigger AS $$
BEGIN
  IF NEW.organization_id IS NULL THEN
    NEW.organization_id := public.ensure_organization_for_user(NEW.organizer_id);
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS events_set_organization ON public.events;
CREATE TRIGGER events_set_organization
  BEFORE INSERT ON public.events
  FOR EACH ROW EXECUTE FUNCTION public.set_event_organization();

-- Every event belongs to one organization (FR-ORG-1). Refuse to continue, and
-- roll the whole migration back, if the backfill missed any.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.events WHERE organization_id IS NULL) THEN
    RAISE EXCEPTION 'organizations backfill left events without an organization';
  END IF;
END $$;

ALTER TABLE public.events ALTER COLUMN organization_id SET NOT NULL;
