ALTER TABLE public.events
  ADD COLUMN IF NOT EXISTS quality_calibration JSONB DEFAULT NULL;
