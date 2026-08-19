-- Add give_id and dream_id to matches table for dream/give based manual matching
ALTER TABLE matches
  ADD COLUMN IF NOT EXISTS give_id uuid REFERENCES gives(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS dream_id uuid REFERENCES dreams(id) ON DELETE SET NULL;
