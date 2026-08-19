CREATE EXTENSION IF NOT EXISTS vector WITH SCHEMA extensions;

ALTER TABLE public.events
  ADD COLUMN IF NOT EXISTS ai_match_surfacing_threshold SMALLINT NOT NULL DEFAULT 75
    CHECK (ai_match_surfacing_threshold BETWEEN 51 AND 100);

CREATE OR REPLACE FUNCTION public.guard_ai_match_threshold_update()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.ai_match_surfacing_threshold IS DISTINCT FROM OLD.ai_match_surfacing_threshold
    AND NOT EXISTS (
      SELECT 1
      FROM public.users_profiles
      WHERE id = auth.uid() AND user_role = 'super_admin'
    )
  THEN
    RAISE EXCEPTION 'Only super admins can update the AI match surfacing threshold'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS guard_ai_match_threshold_update ON public.events;
CREATE TRIGGER guard_ai_match_threshold_update
  BEFORE UPDATE OF ai_match_surfacing_threshold ON public.events
  FOR EACH ROW EXECUTE FUNCTION public.guard_ai_match_threshold_update();

ALTER TABLE public.match_suggestions
  ADD COLUMN IF NOT EXISTS dream_id UUID REFERENCES public.dreams(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS give_id UUID REFERENCES public.gives(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS helpfulness_score SMALLINT
    CHECK (helpfulness_score IS NULL OR helpfulness_score BETWEEN 0 AND 100),
  ADD COLUMN IF NOT EXISTS triggering_lens TEXT
    CHECK (
      triggering_lens IS NULL OR triggering_lens IN (
        'semantic_expansion',
        'direct_intent',
        'indirect_intent',
        'outcome_acceleration',
        'context'
      )
    ),
  ADD COLUMN IF NOT EXISTS one_line_explanation TEXT,
  ADD COLUMN IF NOT EXISTS pair_state TEXT NOT NULL DEFAULT 'pending'
    CHECK (pair_state IN ('pending', 'accepted', 'denied', 'manually_created'));

UPDATE public.match_suggestions
SET
  helpfulness_score = COALESCE(helpfulness_score, confidence),
  one_line_explanation = COALESCE(one_line_explanation, reasoning),
  pair_state = CASE status
    WHEN 'approved' THEN 'accepted'
    WHEN 'rejected' THEN 'denied'
    ELSE 'pending'
  END;

CREATE UNIQUE INDEX IF NOT EXISTS match_suggestions_exact_pair_uidx
  ON public.match_suggestions (event_id, dream_id, give_id);
CREATE INDEX IF NOT EXISTS match_suggestions_surface_idx
  ON public.match_suggestions (event_id, pair_state, helpfulness_score DESC)
  WHERE pair_state = 'pending';

CREATE UNIQUE INDEX IF NOT EXISTS matches_active_exact_pair_uidx
  ON public.matches (event_id, dream_id, give_id)
  WHERE dream_id IS NOT NULL
    AND give_id IS NOT NULL
    AND status <> 'deleted';

CREATE TABLE IF NOT EXISTS public.matching_feedback_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  dream_id UUID NOT NULL,
  give_id UUID NOT NULL,
  dream_text TEXT NOT NULL,
  give_text TEXT NOT NULL,
  ai_score SMALLINT CHECK (ai_score IS NULL OR ai_score BETWEEN 0 AND 100),
  triggering_lens TEXT CHECK (
    triggering_lens IS NULL OR triggering_lens IN (
      'semantic_expansion',
      'direct_intent',
      'indirect_intent',
      'outcome_acceleration',
      'context'
    )
  ),
  action TEXT NOT NULL CHECK (action IN ('accept', 'reject', 'manual')),
  source TEXT NOT NULL CHECK (source IN ('ai_accept', 'ai_reject', 'manual')),
  actor_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS matching_feedback_event_created_idx
  ON public.matching_feedback_logs (event_id, created_at DESC);
CREATE INDEX IF NOT EXISTS matching_feedback_event_action_idx
  ON public.matching_feedback_logs (event_id, action, created_at DESC);

CREATE TABLE IF NOT EXISTS public.matching_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  created_by UUID NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  status TEXT NOT NULL DEFAULT 'queued'
    CHECK (status IN ('queued', 'embedding', 'retrieving', 'scoring', 'completed', 'failed')),
  total_candidates INTEGER NOT NULL DEFAULT 0 CHECK (total_candidates >= 0),
  processed_candidates INTEGER NOT NULL DEFAULT 0 CHECK (processed_candidates >= 0),
  persisted_candidates INTEGER NOT NULL DEFAULT 0 CHECK (persisted_candidates >= 0),
  surfaced_candidates INTEGER NOT NULL DEFAULT 0 CHECK (surfaced_candidates >= 0),
  retry_count SMALLINT NOT NULL DEFAULT 0 CHECK (retry_count BETWEEN 0 AND 3),
  prompt_version TEXT NOT NULL,
  embedding_model TEXT NOT NULL,
  scoring_model TEXT NOT NULL,
  error_message TEXT,
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS matching_runs_one_active_event_uidx
  ON public.matching_runs (event_id)
  WHERE status IN ('queued', 'embedding', 'retrieving', 'scoring');
CREATE INDEX IF NOT EXISTS matching_runs_worker_idx
  ON public.matching_runs (status, updated_at)
  WHERE status IN ('queued', 'embedding', 'retrieving', 'scoring');

CREATE TABLE IF NOT EXISTS public.matching_run_candidates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id UUID NOT NULL REFERENCES public.matching_runs(id) ON DELETE CASCADE,
  event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  dream_id UUID NOT NULL REFERENCES public.dreams(id) ON DELETE CASCADE,
  give_id UUID NOT NULL REFERENCES public.gives(id) ON DELETE CASCADE,
  dream_attendee_id UUID NOT NULL REFERENCES public.event_attendees(id) ON DELETE CASCADE,
  give_attendee_id UUID NOT NULL REFERENCES public.event_attendees(id) ON DELETE CASCADE,
  retrieval_score DOUBLE PRECISION NOT NULL,
  dream_text_hash TEXT NOT NULL,
  give_text_hash TEXT NOT NULL,
  state TEXT NOT NULL DEFAULT 'queued'
    CHECK (state IN ('queued', 'processing', 'completed', 'failed', 'skipped')),
  attempts SMALLINT NOT NULL DEFAULT 0 CHECK (attempts BETWEEN 0 AND 3),
  error_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (run_id, dream_id, give_id),
  CHECK (dream_attendee_id <> give_attendee_id)
);

CREATE INDEX IF NOT EXISTS matching_run_candidates_claim_idx
  ON public.matching_run_candidates (run_id, state, retrieval_score DESC);

CREATE TABLE IF NOT EXISTS public.matching_embeddings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  source_kind TEXT NOT NULL CHECK (source_kind IN ('dream', 'give')),
  dream_id UUID REFERENCES public.dreams(id) ON DELETE CASCADE,
  give_id UUID REFERENCES public.gives(id) ON DELETE CASCADE,
  attendee_id UUID NOT NULL REFERENCES public.event_attendees(id) ON DELETE CASCADE,
  text_hash TEXT NOT NULL,
  embedding extensions.vector(1536) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (
    (source_kind = 'dream' AND dream_id IS NOT NULL AND give_id IS NULL)
    OR
    (source_kind = 'give' AND give_id IS NOT NULL AND dream_id IS NULL)
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS matching_embeddings_dream_uidx
  ON public.matching_embeddings (dream_id);
CREATE UNIQUE INDEX IF NOT EXISTS matching_embeddings_give_uidx
  ON public.matching_embeddings (give_id);
CREATE INDEX IF NOT EXISTS matching_embeddings_event_kind_idx
  ON public.matching_embeddings (event_id, source_kind);

CREATE OR REPLACE FUNCTION public.set_ai_matching_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS matching_runs_updated_at ON public.matching_runs;
CREATE TRIGGER matching_runs_updated_at
  BEFORE UPDATE ON public.matching_runs
  FOR EACH ROW EXECUTE FUNCTION public.set_ai_matching_updated_at();

DROP TRIGGER IF EXISTS matching_run_candidates_updated_at ON public.matching_run_candidates;
CREATE TRIGGER matching_run_candidates_updated_at
  BEFORE UPDATE ON public.matching_run_candidates
  FOR EACH ROW EXECUTE FUNCTION public.set_ai_matching_updated_at();

DROP TRIGGER IF EXISTS matching_embeddings_updated_at ON public.matching_embeddings;
CREATE TRIGGER matching_embeddings_updated_at
  BEFORE UPDATE ON public.matching_embeddings
  FOR EACH ROW EXECUTE FUNCTION public.set_ai_matching_updated_at();

CREATE OR REPLACE FUNCTION public.can_manage_ai_event(p_event_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.events e
    WHERE e.id = p_event_id
      AND (
        e.organizer_id = auth.uid()
        OR EXISTS (
          SELECT 1 FROM public.users_profiles up
          WHERE up.id = auth.uid() AND up.user_role = 'super_admin'
        )
      )
  );
$$;

CREATE OR REPLACE FUNCTION public.claim_matching_candidates(
  p_run_id UUID,
  p_limit INTEGER DEFAULT 25
)
RETURNS SETOF public.matching_run_candidates
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  WITH claimable AS (
    SELECT id
    FROM public.matching_run_candidates
    WHERE run_id = p_run_id
      AND state = 'queued'
      AND attempts < 3
    ORDER BY retrieval_score DESC, id
    FOR UPDATE SKIP LOCKED
    LIMIT LEAST(GREATEST(p_limit, 1), 25)
  )
  UPDATE public.matching_run_candidates candidate
  SET state = 'processing', attempts = attempts + 1
  FROM claimable
  WHERE candidate.id = claimable.id
  RETURNING candidate.*;
END;
$$;

CREATE OR REPLACE FUNCTION public.accept_ai_match_suggestion(
  p_event_id UUID,
  p_suggestion_id UUID
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_suggestion public.match_suggestions%ROWTYPE;
  v_event public.events%ROWTYPE;
  v_give public.gives%ROWTYPE;
  v_dream public.dreams%ROWTYPE;
  v_match_id UUID;
BEGIN
  IF NOT public.can_manage_ai_event(p_event_id) THEN
    RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_suggestion
  FROM public.match_suggestions
  WHERE id = p_suggestion_id AND event_id = p_event_id
  FOR UPDATE;

  IF NOT FOUND OR v_suggestion.pair_state <> 'pending'
    OR v_suggestion.give_id IS NULL OR v_suggestion.dream_id IS NULL
  THEN
    RAISE EXCEPTION 'Suggestion is missing or already reviewed' USING ERRCODE = 'P0002';
  END IF;

  SELECT * INTO v_event FROM public.events WHERE id = p_event_id;
  SELECT * INTO v_give FROM public.gives
    WHERE id = v_suggestion.give_id AND event_id = p_event_id;
  SELECT * INTO v_dream FROM public.dreams
    WHERE id = v_suggestion.dream_id AND event_id = p_event_id;

  IF v_give.id IS NULL OR v_dream.id IS NULL
    OR v_give.attendee_id IS NULL OR v_dream.attendee_id IS NULL
    OR v_give.attendee_id = v_dream.attendee_id
  THEN
    RAISE EXCEPTION 'Invalid exact Dream and Give pair' USING ERRCODE = '23514';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.matches
    WHERE event_id = p_event_id
      AND give_id = v_give.id
      AND dream_id = v_dream.id
      AND status <> 'deleted'
  ) THEN
    RAISE EXCEPTION 'An active match already exists for this pair' USING ERRCODE = '23505';
  END IF;

  INSERT INTO public.matches (
    event_id,
    tenant_id,
    attendee_a_id,
    attendee_b_id,
    direction,
    status,
    give_id,
    dream_id
  ) VALUES (
    p_event_id,
    v_event.tenant_id,
    v_give.attendee_id,
    v_dream.attendee_id,
    'a_gives_b',
    'pending',
    v_give.id,
    v_dream.id
  ) RETURNING id INTO v_match_id;

  UPDATE public.match_suggestions
  SET pair_state = 'accepted', status = 'approved'
  WHERE id = v_suggestion.id;

  INSERT INTO public.matching_feedback_logs (
    event_id, dream_id, give_id, dream_text, give_text, ai_score,
    triggering_lens, action, source, actor_id
  ) VALUES (
    p_event_id, v_dream.id, v_give.id, v_dream.description, v_give.description,
    v_suggestion.helpfulness_score, v_suggestion.triggering_lens,
    'accept', 'ai_accept', auth.uid()
  );

  RETURN v_match_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.deny_ai_match_suggestion(
  p_event_id UUID,
  p_suggestion_id UUID
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_suggestion public.match_suggestions%ROWTYPE;
  v_give public.gives%ROWTYPE;
  v_dream public.dreams%ROWTYPE;
BEGIN
  IF NOT public.can_manage_ai_event(p_event_id) THEN
    RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_suggestion
  FROM public.match_suggestions
  WHERE id = p_suggestion_id AND event_id = p_event_id
  FOR UPDATE;

  IF NOT FOUND OR v_suggestion.pair_state <> 'pending'
    OR v_suggestion.give_id IS NULL OR v_suggestion.dream_id IS NULL
  THEN
    RAISE EXCEPTION 'Suggestion is missing or already reviewed' USING ERRCODE = 'P0002';
  END IF;

  SELECT * INTO v_give FROM public.gives WHERE id = v_suggestion.give_id;
  SELECT * INTO v_dream FROM public.dreams WHERE id = v_suggestion.dream_id;

  UPDATE public.match_suggestions
  SET pair_state = 'denied', status = 'rejected'
  WHERE id = v_suggestion.id;

  INSERT INTO public.matching_feedback_logs (
    event_id, dream_id, give_id, dream_text, give_text, ai_score,
    triggering_lens, action, source, actor_id
  ) VALUES (
    p_event_id, v_dream.id, v_give.id, v_dream.description, v_give.description,
    v_suggestion.helpfulness_score, v_suggestion.triggering_lens,
    'reject', 'ai_reject', auth.uid()
  );

  RETURN v_suggestion.id;
END;
$$;

CREATE OR REPLACE FUNCTION public.create_manual_match_with_feedback(
  p_event_id UUID,
  p_give_id UUID,
  p_dream_id UUID
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_event public.events%ROWTYPE;
  v_give public.gives%ROWTYPE;
  v_dream public.dreams%ROWTYPE;
  v_match_id UUID;
BEGIN
  IF NOT public.can_manage_ai_event(p_event_id) THEN
    RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_event FROM public.events WHERE id = p_event_id;
  SELECT * INTO v_give FROM public.gives
    WHERE id = p_give_id AND event_id = p_event_id;
  SELECT * INTO v_dream FROM public.dreams
    WHERE id = p_dream_id AND event_id = p_event_id;

  IF v_give.id IS NULL OR v_dream.id IS NULL
    OR v_give.attendee_id IS NULL OR v_dream.attendee_id IS NULL
    OR v_give.attendee_id = v_dream.attendee_id
  THEN
    RAISE EXCEPTION 'Invalid exact Dream and Give pair' USING ERRCODE = '23514';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.matches
    WHERE event_id = p_event_id
      AND give_id = p_give_id
      AND dream_id = p_dream_id
      AND status <> 'deleted'
  ) THEN
    RAISE EXCEPTION 'An active match already exists for this pair' USING ERRCODE = '23505';
  END IF;

  INSERT INTO public.matches (
    event_id, tenant_id, attendee_a_id, attendee_b_id, direction, status,
    give_id, dream_id
  ) VALUES (
    p_event_id, v_event.tenant_id, v_give.attendee_id, v_dream.attendee_id,
    'a_gives_b', 'pending', p_give_id, p_dream_id
  ) RETURNING id INTO v_match_id;

  INSERT INTO public.match_suggestions (
    event_id, attendee_a_id, attendee_b_id, status, reasoning,
    give_description, dream_description, dream_id, give_id,
    one_line_explanation, pair_state
  ) VALUES (
    p_event_id, v_give.attendee_id, v_dream.attendee_id, 'approved', NULL,
    v_give.description, v_dream.description, p_dream_id, p_give_id,
    NULL, 'manually_created'
  )
  ON CONFLICT (event_id, dream_id, give_id)
  DO UPDATE SET
    attendee_a_id = EXCLUDED.attendee_a_id,
    attendee_b_id = EXCLUDED.attendee_b_id,
    status = 'approved',
    give_description = EXCLUDED.give_description,
    dream_description = EXCLUDED.dream_description,
    pair_state = 'manually_created';

  INSERT INTO public.matching_feedback_logs (
    event_id, dream_id, give_id, dream_text, give_text, ai_score,
    triggering_lens, action, source, actor_id
  ) VALUES (
    p_event_id, p_dream_id, p_give_id, v_dream.description, v_give.description,
    NULL, NULL, 'manual', 'manual', auth.uid()
  );

  RETURN v_match_id;
END;
$$;

ALTER TABLE public.matching_feedback_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.matching_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.matching_run_candidates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.matching_embeddings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Event managers can view matching feedback"
  ON public.matching_feedback_logs FOR SELECT TO authenticated
  USING (public.can_manage_ai_event(event_id));

CREATE POLICY "Event managers can view matching runs"
  ON public.matching_runs FOR SELECT TO authenticated
  USING (public.can_manage_ai_event(event_id));
CREATE POLICY "Event managers can create matching runs"
  ON public.matching_runs FOR INSERT TO authenticated
  WITH CHECK (public.can_manage_ai_event(event_id) AND created_by = auth.uid());

CREATE POLICY "Event managers can view matching candidates"
  ON public.matching_run_candidates FOR SELECT TO authenticated
  USING (public.can_manage_ai_event(event_id));

CREATE POLICY "Event managers can view matching embeddings"
  ON public.matching_embeddings FOR SELECT TO authenticated
  USING (public.can_manage_ai_event(event_id));

REVOKE ALL ON FUNCTION public.accept_ai_match_suggestion(UUID, UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.deny_ai_match_suggestion(UUID, UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.create_manual_match_with_feedback(UUID, UUID, UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.claim_matching_candidates(UUID, INTEGER) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.accept_ai_match_suggestion(UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.deny_ai_match_suggestion(UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_manual_match_with_feedback(UUID, UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.claim_matching_candidates(UUID, INTEGER) TO service_role;
