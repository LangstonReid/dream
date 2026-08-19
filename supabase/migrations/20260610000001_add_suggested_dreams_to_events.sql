ALTER TABLE public.events
  ADD COLUMN IF NOT EXISTS suggested_dreams JSONB DEFAULT NULL;
