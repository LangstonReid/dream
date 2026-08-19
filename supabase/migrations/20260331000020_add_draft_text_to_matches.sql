-- Store AI-generated draft text on the match so it is only generated once
ALTER TABLE matches
  ADD COLUMN IF NOT EXISTS draft_text text;
