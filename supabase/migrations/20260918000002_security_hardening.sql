-- Security hardening, PR 1 of the September 2026 rebuild.
-- Each block fixes one finding from the September 16 repo assessment.

-- 1. Every attendee token was readable by anyone holding the public key.
--    Token lookups now run through the service-role client on the server.
DROP POLICY IF EXISTS "Token bearer can view their invite" ON public.event_attendees;

-- 2. Any signed-in user could set their own user_role to super_admin or move
--    themselves to another tenant. Revoke column-level UPDATE on the columns
--    that carry authority; the row-level "Update own user" policy still lets a
--    person edit their name, photo, occupation, and link.
--    A column-level REVOKE cannot subtract from a table-level GRANT, so drop the
--    table-level UPDATE and re-grant only the safe columns.
REVOKE UPDATE ON public.users_profiles FROM authenticated;
GRANT UPDATE (name, photo_url, occupation, personal_link, updated_at) ON public.users_profiles TO authenticated;
-- anon should not write to profiles at all.
REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON public.users_profiles FROM anon;

-- 3. Hot-path indexes that were missing. Every attendee dashboard load hits
--    matches by attendee id; the hourly crons scan matches by status.
CREATE INDEX IF NOT EXISTS matches_attendee_a_id_idx ON public.matches (attendee_a_id);
CREATE INDEX IF NOT EXISTS matches_attendee_b_id_idx ON public.matches (attendee_b_id);
CREATE INDEX IF NOT EXISTS matches_status_notified_at_idx ON public.matches (status, notified_at);
CREATE INDEX IF NOT EXISTS dreams_attendee_id_idx ON public.dreams (attendee_id);
CREATE INDEX IF NOT EXISTS gives_attendee_id_idx ON public.gives (attendee_id);
CREATE INDEX IF NOT EXISTS attendee_profiles_event_id_idx ON public.attendee_profiles (event_id);
CREATE INDEX IF NOT EXISTS match_messages_conversation_created_idx
  ON public.match_messages (conversation_id, created_at DESC);

-- 4. Dedupe sent emails per recipient. The pair-notification code retried the
--    side that succeeded whenever the other side failed.
CREATE UNIQUE INDEX IF NOT EXISTS email_log_sent_once_per_recipient_uidx
  ON public.email_log (match_id, email_type, COALESCE(attendee_id, '00000000-0000-0000-0000-000000000000'::uuid))
  WHERE status = 'sent' AND match_id IS NOT NULL;

-- 5. Storage: any authenticated user could overwrite any object in
--    cover-images. Scope update and delete to the object owner.
DROP POLICY IF EXISTS "Authenticated users can update cover images" ON storage.objects;
CREATE POLICY "Owners can update their cover images" ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id = 'cover-images' AND owner = auth.uid())
  WITH CHECK (bucket_id = 'cover-images' AND owner = auth.uid());
CREATE POLICY "Owners can delete their cover images" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'cover-images' AND owner = auth.uid());

-- 6. Dead identity columns: null on every row, superseded by attendee ids.
DROP INDEX IF EXISTS public.dreams_user_id_idx;
DROP INDEX IF EXISTS public.gives_user_id_idx;
DROP INDEX IF EXISTS public.matches_user_a_id_idx;
DROP INDEX IF EXISTS public.matches_user_b_id_idx;
