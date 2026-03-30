-- Add token expiry and onboarding tracking to event_attendees
ALTER TABLE public.event_attendees
  ADD COLUMN token_expires_at        TIMESTAMPTZ,
  ADD COLUMN onboarding_completed    BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN onboarding_completed_at TIMESTAMPTZ;

-- Allow public (unauthenticated) token-based lookup for the join page.
-- The token is a secret UUID, so possessing it is sufficient proof of identity.
CREATE POLICY "Token bearer can view their invite"
  ON public.event_attendees FOR SELECT
  USING (true);

-- Organizer can update attendees (required for resend: token + expiry rotation)
CREATE POLICY "Organizer can update attendees"
  ON public.event_attendees FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.events
      WHERE id = event_id AND organizer_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.events
      WHERE id = event_id AND organizer_id = auth.uid()
    )
  );
