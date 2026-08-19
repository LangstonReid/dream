CREATE TABLE IF NOT EXISTS public.match_message_email_notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  match_id UUID NOT NULL REFERENCES public.matches(id) ON DELETE CASCADE,
  conversation_id UUID NOT NULL REFERENCES public.match_conversations(id) ON DELETE CASCADE,
  recipient_attendee_id UUID NOT NULL REFERENCES public.event_attendees(id) ON DELETE CASCADE,
  last_message_id UUID NOT NULL REFERENCES public.match_messages(id) ON DELETE CASCADE,
  last_message_created_at TIMESTAMPTZ NOT NULL,
  last_sent_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (conversation_id, recipient_attendee_id)
);

CREATE INDEX IF NOT EXISTS match_message_email_notifications_event_idx
  ON public.match_message_email_notifications (event_id, last_sent_at DESC);

CREATE INDEX IF NOT EXISTS match_message_email_notifications_recipient_idx
  ON public.match_message_email_notifications (recipient_attendee_id, conversation_id);

ALTER TABLE public.match_message_email_notifications ENABLE ROW LEVEL SECURITY;
