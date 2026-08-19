-- Fix: organizer-created attendee matches fail RLS because the SELECT policy
-- only covers user_a_id / user_b_id (both NULL for attendee matches).
-- When INSERT + RETURNING is used, Supabase checks the SELECT policy on the
-- returned row. Adding an organizer clause fixes visibility for attendee matches.

-- Drop existing SELECT policy and replace with one that covers organizers too.
DROP POLICY IF EXISTS "Users can view own matches" ON public.matches;

CREATE POLICY "Users and organizers can view matches"
  ON public.matches FOR SELECT
  TO authenticated
  USING (
    -- User is a participant
    user_a_id = auth.uid()
    OR user_b_id = auth.uid()
    -- User is the organizer of the event
    OR EXISTS (
      SELECT 1 FROM public.events
      WHERE id = event_id AND organizer_id = auth.uid()
    )
  );

-- Also update the UPDATE policy so organizers can manage attendee matches
DROP POLICY IF EXISTS "Users can update own matches" ON public.matches;

CREATE POLICY "Users and organizers can update matches"
  ON public.matches FOR UPDATE
  TO authenticated
  USING (
    user_a_id = auth.uid()
    OR user_b_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.events
      WHERE id = event_id AND organizer_id = auth.uid()
    )
  )
  WITH CHECK (
    user_a_id = auth.uid()
    OR user_b_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.events
      WHERE id = event_id AND organizer_id = auth.uid()
    )
  );
