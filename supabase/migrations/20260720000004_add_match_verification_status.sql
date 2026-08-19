ALTER TABLE public.match_suggestions
  ADD COLUMN IF NOT EXISTS verification_status TEXT NOT NULL DEFAULT 'not_required'
    CHECK (verification_status IN ('not_required', 'passed', 'failed')),
  ADD COLUMN IF NOT EXISTS verification_reason TEXT;

UPDATE public.match_suggestions
SET verification_status = 'failed'
WHERE dream_id IS NOT NULL
  AND give_id IS NOT NULL
  AND pair_state = 'pending'
  AND verification_status = 'not_required';

CREATE INDEX IF NOT EXISTS match_suggestions_verified_surface_idx
  ON public.match_suggestions (
    event_id,
    pair_state,
    verification_status,
    helpfulness_score DESC
  )
  WHERE pair_state = 'pending' AND verification_status = 'passed';
