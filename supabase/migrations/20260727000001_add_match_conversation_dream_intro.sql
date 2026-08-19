ALTER TABLE public.match_conversations
  ADD COLUMN IF NOT EXISTS dream_intro_body TEXT,
  ADD COLUMN IF NOT EXISTS dream_intro_created_at TIMESTAMPTZ;
