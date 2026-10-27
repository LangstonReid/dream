-- Logins created through Google are attendees, never organizers.
--
-- handle_new_user() gives every new auth user a users_profiles row with role
-- 'user', which the app treats as an organizer. Attendees made by the server
-- carry raw_user_meta_data.kind = 'attendee' and are skipped. A person who
-- first signs in with Google has neither, so they were made an organizer and
-- could open the dashboard.
--
-- Organizers register with an email and password (provider 'email'), and a
-- later Google sign-in with the same verified email is linked to that same
-- user, not a new one. So only email sign-ups get an organizer profile; any
-- other provider is skipped here and is made an attendee by the app.
--
-- Reversible: restore the previous body from 20260918000009_people_accounts.sql.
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
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;
