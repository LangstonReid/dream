CREATE TABLE IF NOT EXISTS public.match_conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  match_id UUID NOT NULL REFERENCES public.matches(id) ON DELETE CASCADE,
  realtime_channel_key UUID NOT NULL DEFAULT gen_random_uuid(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (match_id),
  UNIQUE (realtime_channel_key)
);

CREATE TABLE IF NOT EXISTS public.match_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  match_id UUID NOT NULL REFERENCES public.matches(id) ON DELETE CASCADE,
  conversation_id UUID NOT NULL REFERENCES public.match_conversations(id) ON DELETE CASCADE,
  sender_attendee_id UUID NOT NULL REFERENCES public.event_attendees(id) ON DELETE CASCADE,
  body TEXT NOT NULL CHECK (char_length(btrim(body)) BETWEEN 1 AND 2000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS public.match_message_reads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID NOT NULL REFERENCES public.match_conversations(id) ON DELETE CASCADE,
  attendee_id UUID NOT NULL REFERENCES public.event_attendees(id) ON DELETE CASCADE,
  last_read_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (conversation_id, attendee_id)
);

CREATE INDEX IF NOT EXISTS match_conversations_event_idx
  ON public.match_conversations (event_id, updated_at DESC);

CREATE INDEX IF NOT EXISTS match_messages_conversation_created_idx
  ON public.match_messages (conversation_id, created_at ASC)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS match_messages_event_match_created_idx
  ON public.match_messages (event_id, match_id, created_at DESC)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS match_message_reads_attendee_idx
  ON public.match_message_reads (attendee_id, conversation_id);

ALTER TABLE public.match_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.match_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.match_message_reads ENABLE ROW LEVEL SECURITY;
