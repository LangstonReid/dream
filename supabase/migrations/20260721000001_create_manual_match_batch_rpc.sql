CREATE OR REPLACE FUNCTION public.create_manual_matches_with_feedback(
  p_event_id UUID,
  p_pairs JSONB
)
RETURNS TABLE(created_match_id UUID, created_dream_id UUID, created_give_id UUID)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_event public.events%ROWTYPE;
  v_pair JSONB;
  v_dream public.dreams%ROWTYPE;
  v_give public.gives%ROWTYPE;
  v_dream_id UUID;
  v_give_id UUID;
  v_match_id UUID;
  v_seen TEXT[] := ARRAY[]::TEXT[];
  v_pair_key TEXT;
BEGIN
  IF NOT public.can_manage_ai_event(p_event_id) THEN
    RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501';
  END IF;

  IF p_pairs IS NULL
    OR jsonb_typeof(p_pairs) <> 'array'
    OR jsonb_array_length(p_pairs) = 0
  THEN
    RAISE EXCEPTION 'At least one Dream and Give pair is required'
      USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_event FROM public.events AS e WHERE e.id = p_event_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Event not found' USING ERRCODE = 'P0002';
  END IF;

  FOR v_pair IN SELECT * FROM jsonb_array_elements(p_pairs)
  LOOP
    v_dream_id := NULLIF(v_pair->>'dreamId', '')::UUID;
    v_give_id := NULLIF(v_pair->>'giveId', '')::UUID;

    IF v_dream_id IS NULL OR v_give_id IS NULL THEN
      RAISE EXCEPTION 'Each pair must include dreamId and giveId'
        USING ERRCODE = '22023';
    END IF;

    v_pair_key := v_dream_id::TEXT || ':' || v_give_id::TEXT;
    IF v_pair_key = ANY(v_seen) THEN
      RAISE EXCEPTION 'Duplicate Dream and Give pair submitted'
        USING ERRCODE = '23505';
    END IF;
    v_seen := array_append(v_seen, v_pair_key);

    SELECT * INTO v_dream FROM public.dreams AS d
      WHERE d.id = v_dream_id AND d.event_id = p_event_id;
    SELECT * INTO v_give FROM public.gives AS g
      WHERE g.id = v_give_id AND g.event_id = p_event_id;

    IF v_dream.id IS NULL OR v_give.id IS NULL
      OR v_dream.attendee_id IS NULL OR v_give.attendee_id IS NULL
    THEN
      RAISE EXCEPTION 'Invalid exact Dream and Give pair'
        USING ERRCODE = '23514';
    END IF;

    IF v_dream.attendee_id = v_give.attendee_id THEN
      RAISE EXCEPTION 'A Dream and Give from the same attendee cannot be matched'
        USING ERRCODE = '23514';
    END IF;

    IF EXISTS (
      SELECT 1 FROM public.matches AS m
      WHERE m.event_id = p_event_id
        AND m.dream_id = v_dream_id
        AND m.give_id = v_give_id
        AND m.status <> 'deleted'
    ) THEN
      RAISE EXCEPTION 'An active match already exists for this pair'
        USING ERRCODE = '23505';
    END IF;
  END LOOP;

  FOREACH v_pair_key IN ARRAY v_seen
  LOOP
    v_dream_id := split_part(v_pair_key, ':', 1)::UUID;
    v_give_id := split_part(v_pair_key, ':', 2)::UUID;

    SELECT * INTO v_dream FROM public.dreams AS d
      WHERE d.id = v_dream_id AND d.event_id = p_event_id;
    SELECT * INTO v_give FROM public.gives AS g
      WHERE g.id = v_give_id AND g.event_id = p_event_id;

    INSERT INTO public.matches (
      event_id, tenant_id, attendee_a_id, attendee_b_id, direction, status,
      give_id, dream_id
    ) VALUES (
      p_event_id, v_event.tenant_id, v_give.attendee_id, v_dream.attendee_id,
      'a_gives_b', 'pending', v_give_id, v_dream_id
    ) RETURNING id INTO v_match_id;

    UPDATE public.match_suggestions AS ms
    SET
      attendee_a_id = v_give.attendee_id,
      attendee_b_id = v_dream.attendee_id,
      status = 'approved',
      give_description = v_give.description,
      dream_description = v_dream.description,
      pair_state = 'manually_created'
    WHERE ms.event_id = p_event_id
      AND ms.dream_id = v_dream_id
      AND ms.give_id = v_give_id;

    IF NOT FOUND THEN
      INSERT INTO public.match_suggestions (
        event_id, attendee_a_id, attendee_b_id, status, reasoning,
        give_description, dream_description, dream_id, give_id,
        one_line_explanation, pair_state
      ) VALUES (
        p_event_id, v_give.attendee_id, v_dream.attendee_id, 'approved', NULL,
        v_give.description, v_dream.description, v_dream_id, v_give_id,
        NULL, 'manually_created'
      );
    END IF;

    INSERT INTO public.matching_feedback_logs (
      event_id, dream_id, give_id, dream_text, give_text, ai_score,
      triggering_lens, action, source, actor_id
    ) VALUES (
      p_event_id, v_dream_id, v_give_id,
      v_dream.description, v_give.description,
      NULL, NULL, 'manual', 'manual', auth.uid()
    );

    created_match_id := v_match_id;
    created_dream_id := v_dream_id;
    created_give_id := v_give_id;
    RETURN NEXT;
  END LOOP;
END;
$$;

REVOKE ALL ON FUNCTION public.create_manual_matches_with_feedback(UUID, JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_manual_matches_with_feedback(UUID, JSONB) TO authenticated;
