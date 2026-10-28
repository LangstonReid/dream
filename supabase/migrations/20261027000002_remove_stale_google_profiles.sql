-- Remove organizer profiles that the old handle_new_user() gave to logins made
-- through Google.
--
-- Before 20261027000001, every new auth user got a users_profiles row with role
-- 'user', which the app treats as organizer access. A Google-only login got one
-- too, so it could reach /choose and open the dashboard. That migration stops
-- new rows; this one removes the ones already there.
--
-- A row is removed only when all of these hold:
--   - the auth user has no email identity (organizers register with email, and
--     a Google sign-in linked to an organizer keeps theirs);
--   - the role is the default 'user', so super admins and explicit organizers
--     are never touched;
--   - the user owns no events.
--
-- Apply 20261027000001 first, then this, then deploy the code. If the code goes
-- out first, every Google sign-up is made an organizer by the old trigger.
--
-- Not reversible: the rows held nothing the login did not already carry.
DELETE FROM public.users_profiles p
WHERE p.user_role = 'user'
  AND NOT EXISTS (
    SELECT 1 FROM auth.identities i
    WHERE i.user_id = p.id AND i.provider = 'email'
  )
  AND NOT EXISTS (
    SELECT 1 FROM public.events e WHERE e.organizer_id = p.id
  );
