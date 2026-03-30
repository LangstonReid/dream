ALTER TABLE public.events
  ADD COLUMN IF NOT EXISTS host_name       TEXT,
  ADD COLUMN IF NOT EXISTS cover_image_url TEXT,
  ADD COLUMN IF NOT EXISTS accent_color    TEXT,
  ADD COLUMN IF NOT EXISTS event_date      TEXT,
  ADD COLUMN IF NOT EXISTS location        TEXT;
