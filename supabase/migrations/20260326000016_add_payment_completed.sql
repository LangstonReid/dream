ALTER TABLE public.events
  ADD COLUMN IF NOT EXISTS payment_completed BOOLEAN NOT NULL DEFAULT false;
