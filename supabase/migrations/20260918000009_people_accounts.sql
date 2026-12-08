-- Attendee accounts: one person per email, across events and roles.
--
-- Until now an attendee existed only inside one event (event_attendees row,
-- per-event token). This migration adds `people`, the identity that outlives
-- any single event, links every existing attendee row to a person by email,
-- and lets a person become a Supabase auth user so they can sign in from
-- dream.inc. See dream-attendee-account-brief.md.

-- ── 1. people ───────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.people (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_user_id UUID UNIQUE REFERENCES auth.users(id) ON DELETE SET NULL,
  email TEXT NOT NULL UNIQUE CHECK (email = lower(email)),
  phone TEXT,
  display_name TEXT,
  avatar_url TEXT,
  password_set_at TIMESTAMPTZ,
  first_event_id UUID REFERENCES public.events(id) ON DELETE SET NULL,
  last_event_id UUID REFERENCES public.events(id) ON DELETE SET NULL,
  home_intro_seen_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.people ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "People can view themselves" ON public.people;
CREATE POLICY "People can view themselves"
  ON public.people FOR SELECT TO authenticated
  USING (auth_user_id = auth.uid());

DROP POLICY IF EXISTS "People can update themselves" ON public.people;
CREATE POLICY "People can update themselves"
  ON public.people FOR UPDATE TO authenticated
  USING (auth_user_id = auth.uid())
  WITH CHECK (auth_user_id = auth.uid());

DROP TRIGGER IF EXISTS people_updated_at ON public.people;
CREATE TRIGGER people_updated_at
  BEFORE UPDATE ON public.people
  FOR EACH ROW EXECUTE FUNCTION public.set_ai_matching_updated_at();

-- ── 2. Link attendee rows to people ─────────────────────────────────────────
ALTER TABLE public.event_attendees
  ADD COLUMN IF NOT EXISTS person_id UUID REFERENCES public.people(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS event_attendees_person_id_idx ON public.event_attendees (person_id);

-- Backfill: one person per distinct lowercased email.
INSERT INTO public.people (email, display_name, phone, created_at)
SELECT lower(a.email), (array_agg(a.name ORDER BY a.created_at))[1], NULL, min(a.created_at)
FROM public.event_attendees a
WHERE a.email IS NOT NULL AND a.email <> ''
GROUP BY lower(a.email)
ON CONFLICT (email) DO NOTHING;

UPDATE public.event_attendees a
SET person_id = p.id
FROM public.people p
WHERE a.person_id IS NULL AND lower(a.email) = p.email;

-- first_event_id / last_event_id from the attendee rows we just linked.
UPDATE public.people p
SET first_event_id = f.event_id, last_event_id = l.event_id
FROM (
  SELECT DISTINCT ON (person_id) person_id, event_id
  FROM public.event_attendees WHERE person_id IS NOT NULL
  ORDER BY person_id, created_at ASC
) f,
(
  SELECT DISTINCT ON (person_id) person_id, event_id
  FROM public.event_attendees WHERE person_id IS NOT NULL
  ORDER BY person_id, created_at DESC
) l
WHERE p.id = f.person_id AND p.id = l.person_id;

-- Every new attendee row attaches to a person automatically, whichever route
-- created it. Never a second person for the same email.
CREATE OR REPLACE FUNCTION public.attach_person_to_attendee()
RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_person_id UUID;
BEGIN
  IF NEW.person_id IS NOT NULL OR NEW.email IS NULL OR NEW.email = '' THEN
    RETURN NEW;
  END IF;

  INSERT INTO public.people (email, display_name, first_event_id, last_event_id)
  VALUES (lower(NEW.email), NEW.name, NEW.event_id, NEW.event_id)
  ON CONFLICT (email) DO UPDATE SET last_event_id = EXCLUDED.last_event_id
  RETURNING id INTO v_person_id;

  NEW.person_id := v_person_id;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS event_attendees_attach_person ON public.event_attendees;
CREATE TRIGGER event_attendees_attach_person
  BEFORE INSERT ON public.event_attendees
  FOR EACH ROW EXECUTE FUNCTION public.attach_person_to_attendee();

-- Every new attendee row is an invitation (or a public join) in the person's
-- own history.
CREATE OR REPLACE FUNCTION public.log_attendee_invited()
RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF NEW.person_id IS NOT NULL THEN
    INSERT INTO public.attendee_activity (person_id, event_id, kind)
    VALUES (NEW.person_id, NEW.event_id, 'invited');
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS event_attendees_log_invited ON public.event_attendees;
CREATE TRIGGER event_attendees_log_invited
  AFTER INSERT ON public.event_attendees
  FOR EACH ROW EXECUTE FUNCTION public.log_attendee_invited();

-- ── 3. Dreams and gives: person link and copies ─────────────────────────────
-- person_id lets Home list entries across events in one query.
-- copied_from_id records "brought to another event" so edits stay per event.
-- event_id and tenant_id become nullable for person-level entries written on
-- dream.inc before any event has adopted them.
ALTER TABLE public.dreams
  ADD COLUMN IF NOT EXISTS person_id UUID REFERENCES public.people(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS copied_from_id UUID REFERENCES public.dreams(id) ON DELETE SET NULL,
  ALTER COLUMN event_id DROP NOT NULL,
  ALTER COLUMN tenant_id DROP NOT NULL;
ALTER TABLE public.gives
  ADD COLUMN IF NOT EXISTS person_id UUID REFERENCES public.people(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS copied_from_id UUID REFERENCES public.gives(id) ON DELETE SET NULL,
  ALTER COLUMN event_id DROP NOT NULL,
  ALTER COLUMN tenant_id DROP NOT NULL;

CREATE INDEX IF NOT EXISTS dreams_person_id_idx ON public.dreams (person_id);
CREATE INDEX IF NOT EXISTS gives_person_id_idx ON public.gives (person_id);

UPDATE public.dreams d SET person_id = a.person_id
FROM public.event_attendees a WHERE d.attendee_id = a.id AND d.person_id IS NULL;
UPDATE public.gives g SET person_id = a.person_id
FROM public.event_attendees a WHERE g.attendee_id = a.id AND g.person_id IS NULL;

-- Keep person_id in step on future inserts.
CREATE OR REPLACE FUNCTION public.attach_person_to_entry()
RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF NEW.person_id IS NULL AND NEW.attendee_id IS NOT NULL THEN
    SELECT person_id INTO NEW.person_id FROM public.event_attendees WHERE id = NEW.attendee_id;
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS dreams_attach_person ON public.dreams;
CREATE TRIGGER dreams_attach_person BEFORE INSERT ON public.dreams
  FOR EACH ROW EXECUTE FUNCTION public.attach_person_to_entry();
DROP TRIGGER IF EXISTS gives_attach_person ON public.gives;
CREATE TRIGGER gives_attach_person BEFORE INSERT ON public.gives
  FOR EACH ROW EXECUTE FUNCTION public.attach_person_to_entry();

-- People read their own entries, in any event.
DROP POLICY IF EXISTS "People can view own dreams" ON public.dreams;
CREATE POLICY "People can view own dreams"
  ON public.dreams FOR SELECT TO authenticated
  USING (person_id IN (SELECT id FROM public.people WHERE auth_user_id = auth.uid()));
DROP POLICY IF EXISTS "People can view own gives" ON public.gives;
CREATE POLICY "People can view own gives"
  ON public.gives FOR SELECT TO authenticated
  USING (person_id IN (SELECT id FROM public.people WHERE auth_user_id = auth.uid()));
DROP POLICY IF EXISTS "People can view own attendee rows" ON public.event_attendees;
CREATE POLICY "People can view own attendee rows"
  ON public.event_attendees FOR SELECT TO authenticated
  USING (person_id IN (SELECT id FROM public.people WHERE auth_user_id = auth.uid()));

-- ── 4. Attendee activity: the "How you got here" log ────────────────────────
-- Facts about the person's own history. Never message bodies.
CREATE TABLE IF NOT EXISTS public.attendee_activity (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  person_id UUID NOT NULL REFERENCES public.people(id) ON DELETE CASCADE,
  event_id UUID REFERENCES public.events(id) ON DELETE SET NULL,
  kind TEXT NOT NULL CHECK (kind IN (
    'invited', 'joined', 'matched', 'accepted', 'introduced', 'replied',
    'account_created', 'password_set', 'entry_added'
  )),
  other_first_name TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS attendee_activity_person_created_idx
  ON public.attendee_activity (person_id, created_at DESC);
ALTER TABLE public.attendee_activity ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "People can view own activity" ON public.attendee_activity;
CREATE POLICY "People can view own activity"
  ON public.attendee_activity FOR SELECT TO authenticated
  USING (person_id IN (SELECT id FROM public.people WHERE auth_user_id = auth.uid()));

-- Backfill invited/joined rows for existing attendees so Home is not empty.
INSERT INTO public.attendee_activity (person_id, event_id, kind, created_at)
SELECT a.person_id, a.event_id, 'invited', a.created_at
FROM public.event_attendees a WHERE a.person_id IS NOT NULL;
INSERT INTO public.attendee_activity (person_id, event_id, kind, created_at)
SELECT a.person_id, a.event_id, 'joined', COALESCE(a.onboarding_completed_at, a.created_at)
FROM public.event_attendees a WHERE a.person_id IS NOT NULL AND a.onboarding_completed;

-- ── 5. Auth users for attendees do not get an organizer profile ─────────────
-- handle_new_user() gave every new auth user a users_profiles row with role
-- 'user', which the app treats as an organizer. Attendee auth users are
-- created with raw_user_meta_data.kind = 'attendee' and are skipped here.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger AS $$
BEGIN
  IF NEW.raw_user_meta_data->>'kind' = 'attendee' THEN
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
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- ── 6. Which attendee rows have a proven email ─────────────────────────────
-- Organizer-invited rows are proven (the invite went to that inbox). Rows the
-- attendee typed themselves through a public join link are not, and get a
-- session only after they open an emailed link.
ALTER TABLE public.event_attendees
  ADD COLUMN IF NOT EXISTS email_verified BOOLEAN NOT NULL DEFAULT TRUE;

-- ── 7. Auth user lookup by email ────────────────────────────────────────────
-- supabase-js has no getUserByEmail. Used when a person who already has an
-- organizer account joins an event as an attendee, so we link rather than
-- try to create a second auth user.
CREATE OR REPLACE FUNCTION public.auth_user_id_for_email(p_email TEXT)
RETURNS UUID
LANGUAGE sql SECURITY DEFINER SET search_path = public, auth
AS $$
  SELECT id FROM auth.users WHERE lower(email) = lower(p_email) LIMIT 1;
$$;
REVOKE ALL ON FUNCTION public.auth_user_id_for_email(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.auth_user_id_for_email(TEXT) TO service_role;
