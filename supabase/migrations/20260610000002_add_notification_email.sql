ALTER TABLE public.event_attendees
  ADD COLUMN IF NOT EXISTS notification_email TEXT DEFAULT NULL;
