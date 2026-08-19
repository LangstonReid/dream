-- ─────────────────────────────────────────────────────────────────────────────
-- Migration: enforce_tenant_rls
-- Fixes permissive RLS policies and backfills NULL tenant_id values so that
-- every organizer session is strictly isolated to their own tenant's data.
-- ─────────────────────────────────────────────────────────────────────────────

-- ── 1. Backfill NULL tenant_id values ────────────────────────────────────────
-- Users without a tenant become their own single-user tenant (tenant_id = id)
UPDATE public.users_profiles
SET tenant_id = id
WHERE tenant_id IS NULL;

-- Events inherit tenant_id from their organizer
UPDATE public.events e
SET tenant_id = up.tenant_id
FROM public.users_profiles up
WHERE e.organizer_id = up.id
  AND e.tenant_id IS NULL;

-- Child tables propagate from event
UPDATE public.event_attendees ea
SET tenant_id = e.tenant_id
FROM public.events e
WHERE ea.event_id = e.id AND ea.tenant_id IS NULL;

UPDATE public.dreams d
SET tenant_id = e.tenant_id
FROM public.events e
WHERE d.event_id = e.id AND d.tenant_id IS NULL;

UPDATE public.gives g
SET tenant_id = e.tenant_id
FROM public.events e
WHERE g.event_id = e.id AND g.tenant_id IS NULL;

UPDATE public.matches m
SET tenant_id = e.tenant_id
FROM public.events e
WHERE m.event_id = e.id AND m.tenant_id IS NULL;


-- ── 2. Tenant helper function ─────────────────────────────────────────────────
-- COALESCE(tenant_id, id) ensures the function never returns NULL.
-- STABLE allows Postgres to cache the result within a single statement.
-- SECURITY DEFINER lets the function read users_profiles regardless of caller policies.
CREATE OR REPLACE FUNCTION public.get_my_tenant_id()
  RETURNS uuid
  STABLE SECURITY DEFINER
  LANGUAGE sql AS $$
    SELECT COALESCE(tenant_id, id)
    FROM public.users_profiles
    WHERE id = auth.uid()
  $$;


-- ── 3. users_profiles — scope SELECT to own tenant ───────────────────────────
DROP POLICY IF EXISTS "View all users" ON public.users_profiles;

CREATE POLICY "Users can view own tenant profiles"
  ON public.users_profiles FOR SELECT TO authenticated
  USING (
    id = auth.uid()
    OR tenant_id = public.get_my_tenant_id()
  );


-- ── 4. dreams — event-ownership SELECT + tenant-checked INSERT ────────────────
DROP POLICY IF EXISTS "Authenticated users can view dreams" ON public.dreams;

CREATE POLICY "Users can view event dreams"
  ON public.dreams FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR event_id IN (
      SELECT id FROM public.events WHERE organizer_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Users can create own dreams" ON public.dreams;

CREATE POLICY "Users can create own dreams"
  ON public.dreams FOR INSERT TO authenticated
  WITH CHECK (
    (user_id = auth.uid() OR user_id IS NULL)
    AND tenant_id = public.get_my_tenant_id()
  );


-- ── 5. gives — same pattern as dreams ────────────────────────────────────────
DROP POLICY IF EXISTS "Authenticated users can view gives" ON public.gives;

CREATE POLICY "Users can view event gives"
  ON public.gives FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR event_id IN (
      SELECT id FROM public.events WHERE organizer_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Users can create own gives" ON public.gives;

CREATE POLICY "Users can create own gives"
  ON public.gives FOR INSERT TO authenticated
  WITH CHECK (
    (user_id = auth.uid() OR user_id IS NULL)
    AND tenant_id = public.get_my_tenant_id()
  );


-- ── 6. matches — add tenant scope to SELECT and INSERT ───────────────────────
DROP POLICY IF EXISTS "Users and organizers can view matches" ON public.matches;

CREATE POLICY "Users and organizers can view matches"
  ON public.matches FOR SELECT TO authenticated
  USING (
    tenant_id = public.get_my_tenant_id()
    AND (
      user_a_id = auth.uid()
      OR user_b_id = auth.uid()
      OR EXISTS (
        SELECT 1 FROM public.events
        WHERE id = event_id AND organizer_id = auth.uid()
      )
    )
  );

DROP POLICY IF EXISTS "Organizers can create matches" ON public.matches;

CREATE POLICY "Organizers can create matches"
  ON public.matches FOR INSERT TO authenticated
  WITH CHECK (
    tenant_id = public.get_my_tenant_id()
    AND (
      EXISTS (
        SELECT 1 FROM public.events
        WHERE id = event_id AND organizer_id = auth.uid()
      )
      OR EXISTS (
        SELECT 1 FROM public.users_profiles
        WHERE id = auth.uid() AND user_role = 'super_admin'
      )
    )
  );


-- ── 7. events — enforce tenant_id on INSERT ───────────────────────────────────
DROP POLICY IF EXISTS "Organizer can create events" ON public.events;

CREATE POLICY "Organizer can create events"
  ON public.events FOR INSERT TO authenticated
  WITH CHECK (
    organizer_id = auth.uid()
    AND tenant_id = public.get_my_tenant_id()
  );


-- ── 8. event_attendees — enforce tenant_id on INSERT ─────────────────────────
DROP POLICY IF EXISTS "Organizer can add attendees" ON public.event_attendees;

CREATE POLICY "Organizer can add attendees"
  ON public.event_attendees FOR INSERT TO authenticated
  WITH CHECK (
    tenant_id = public.get_my_tenant_id()
    AND EXISTS (
      SELECT 1 FROM public.events
      WHERE id = event_id AND organizer_id = auth.uid()
    )
  );
