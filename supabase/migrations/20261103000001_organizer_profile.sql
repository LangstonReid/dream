-- Organizer profile and account. SRS 3.6, FR-PRO-1 and FR-PRO-2.
--
-- 1. Profile fields. users_profiles already holds name, photo_url, occupation
--    and personal_link. This adds a host name (the default shown to attendees
--    when an event sets none), a short bio, and contact details. Length limits
--    are enforced here as well as in the API.
--
-- 2. Signed-in devices. auth.sessions is not readable through the API, so two
--    small functions expose only the caller's own sessions: one lists them,
--    one ends one of them. IP addresses are not returned.
--
-- To undo: drop the two functions, then drop the four columns.

-- ── 1. Profile fields ────────────────────────────────────────────────────────

ALTER TABLE public.users_profiles
  ADD COLUMN IF NOT EXISTS host_name     TEXT CHECK (char_length(host_name) <= 80),
  ADD COLUMN IF NOT EXISTS bio           TEXT CHECK (char_length(bio) <= 300),
  ADD COLUMN IF NOT EXISTS contact_email TEXT CHECK (char_length(contact_email) <= 254),
  ADD COLUMN IF NOT EXISTS contact_phone TEXT CHECK (char_length(contact_phone) <= 30);

-- Signed-in organizers update their own row, and only these columns
-- (20260918000002_security_hardening.sql). The new fields join that list.
GRANT UPDATE (host_name, bio, contact_email, contact_phone)
  ON public.users_profiles TO authenticated;

-- ── 2. Signed-in devices ─────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.my_sessions()
RETURNS TABLE (
  id          UUID,
  created_at  TIMESTAMPTZ,
  last_active TIMESTAMPTZ,
  user_agent  TEXT,
  is_current  BOOLEAN
)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, auth
AS $$
  SELECT s.id,
         s.created_at,
         COALESCE(s.refreshed_at::timestamptz, s.updated_at, s.created_at),
         s.user_agent,
         s.id = NULLIF(auth.jwt() ->> 'session_id', '')::uuid
  FROM auth.sessions s
  WHERE s.user_id = auth.uid()
    AND (s.not_after IS NULL OR s.not_after > NOW())
  ORDER BY 3 DESC
$$;

CREATE OR REPLACE FUNCTION public.revoke_my_session(p_session_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, auth
AS $$
BEGIN
  DELETE FROM auth.sessions
  WHERE id = p_session_id AND user_id = auth.uid();
  RETURN FOUND;
END;
$$;

REVOKE ALL ON FUNCTION public.my_sessions() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.revoke_my_session(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.my_sessions() TO authenticated;
GRANT EXECUTE ON FUNCTION public.revoke_my_session(UUID) TO authenticated;
