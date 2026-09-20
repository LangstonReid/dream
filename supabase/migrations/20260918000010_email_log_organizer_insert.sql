-- Organizers send invitation, reminder and match emails from their own
-- session (RLS client), and the orchestrator records every attempt in
-- email_log. Until now only super admins could insert there, so every
-- organizer-triggered send was recorded as "could not be recorded" and the
-- UI reported the invitation as failed even when it was delivered.
--
-- Organizers may insert rows attributed to themselves. Reading stays as it
-- was (own rows + super admin). Updates from the delivery webhook and the
-- cron sender use the admin client and bypass RLS.

DROP POLICY IF EXISTS "Organizers can record own email sends" ON public.email_log;
CREATE POLICY "Organizers can record own email sends"
  ON public.email_log
  FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());
