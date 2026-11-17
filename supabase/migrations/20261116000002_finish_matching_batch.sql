CREATE OR REPLACE FUNCTION public.finish_matching_batch(
  p_run_id UUID,
  p_event_id UUID,
  p_usage JSONB,
  p_sources JSONB,
  p_suggestions JSONB,
  p_scores JSONB,
  p_candidates JSONB,
  p_changed_reason TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_usage JSONB;
  v_changed_ids JSONB;
  v_changed_pairs JSONB;
BEGIN
  FOR v_usage IN
    SELECT value FROM jsonb_array_elements(COALESCE(p_usage, '[]'::jsonb))
  LOOP
    PERFORM public.record_ai_spend(
      p_event_id,
      p_run_id,
      v_usage->>'purpose',
      v_usage->>'model',
      COALESCE((v_usage->>'input_tokens')::INTEGER, 0),
      COALESCE((v_usage->>'output_tokens')::INTEGER, 0),
      COALESCE((v_usage->>'cost_cents')::NUMERIC, 0)
    );
  END LOOP;

  SELECT
    COALESCE(jsonb_agg(DISTINCT s->>'candidate_id'), '[]'::jsonb),
    COALESCE(jsonb_agg(DISTINCT (s->>'dream_id') || ':' || (s->>'give_id')), '[]'::jsonb)
  INTO v_changed_ids, v_changed_pairs
  FROM jsonb_array_elements(COALESCE(p_sources, '[]'::jsonb)) AS s
  LEFT JOIN public.dreams d ON d.id = (s->>'dream_id')::UUID
  LEFT JOIN public.gives g ON g.id = (s->>'give_id')::UUID
  LEFT JOIN public.attendee_profiles dp
    ON dp.event_id = p_event_id AND dp.attendee_id = (s->>'dream_attendee_id')::UUID
  LEFT JOIN public.attendee_profiles gp
    ON gp.event_id = p_event_id AND gp.attendee_id = (s->>'give_attendee_id')::UUID
  WHERE d.id IS NULL
     OR g.id IS NULL
     OR d.description IS DISTINCT FROM s->'dream'->>'description'
     OR d.category IS DISTINCT FROM s->'dream'->>'category'
     OR COALESCE(to_jsonb(d.tags), 'null'::jsonb)
          IS DISTINCT FROM COALESCE(s->'dream'->'tags', 'null'::jsonb)
     OR g.description IS DISTINCT FROM s->'give'->>'description'
     OR g.category IS DISTINCT FROM s->'give'->>'category'
     OR COALESCE(to_jsonb(g.tags), 'null'::jsonb)
          IS DISTINCT FROM COALESCE(s->'give'->'tags', 'null'::jsonb)
     OR (
       dp.attendee_id IS NOT NULL
       AND (
         dp.occupation IS DISTINCT FROM s->'dream_profile'->>'occupation'
         OR dp.one_liner IS DISTINCT FROM s->'dream_profile'->>'one_liner'
       )
     )
     OR (
       gp.attendee_id IS NOT NULL
       AND (
         gp.occupation IS DISTINCT FROM s->'give_profile'->>'occupation'
         OR gp.one_liner IS DISTINCT FROM s->'give_profile'->>'one_liner'
       )
     );

  INSERT INTO public.match_suggestions (
    event_id, attendee_a_id, attendee_b_id, status, reasoning, confidence,
    give_description, dream_description, dream_id, give_id, helpfulness_score,
    triggering_lens, one_line_explanation, pair_state, verification_status,
    verification_reason
  )
  SELECT
    x.event_id, x.attendee_a_id, x.attendee_b_id, x.status, x.reasoning, x.confidence,
    x.give_description, x.dream_description, x.dream_id, x.give_id, x.helpfulness_score,
    x.triggering_lens, x.one_line_explanation, x.pair_state, x.verification_status,
    x.verification_reason
  FROM jsonb_populate_recordset(
    NULL::public.match_suggestions,
    COALESCE(p_suggestions, '[]'::jsonb)
  ) AS x
  WHERE NOT (v_changed_pairs ? (x.dream_id::TEXT || ':' || x.give_id::TEXT))
  ON CONFLICT (event_id, dream_id, give_id) DO NOTHING;

  INSERT INTO public.matching_scores (
    dream_text_hash, give_text_hash, helpfulness_score, triggering_lens,
    one_line_explanation, verification_status, verification_reason,
    scoring_model, prompt_version
  )
  SELECT DISTINCT ON (x.dream_text_hash, x.give_text_hash)
    x.dream_text_hash, x.give_text_hash, x.helpfulness_score, x.triggering_lens,
    x.one_line_explanation, x.verification_status, x.verification_reason,
    x.scoring_model, x.prompt_version
  FROM jsonb_array_elements(COALESCE(p_scores, '[]'::jsonb)) AS e
  CROSS JOIN LATERAL jsonb_populate_record(NULL::public.matching_scores, e) AS x
  WHERE NOT (v_changed_pairs ? ((e->>'dream_id') || ':' || (e->>'give_id')))
  ORDER BY x.dream_text_hash, x.give_text_hash
  ON CONFLICT (dream_text_hash, give_text_hash) DO UPDATE SET
    helpfulness_score = EXCLUDED.helpfulness_score,
    triggering_lens = EXCLUDED.triggering_lens,
    one_line_explanation = EXCLUDED.one_line_explanation,
    verification_status = EXCLUDED.verification_status,
    verification_reason = EXCLUDED.verification_reason,
    scoring_model = EXCLUDED.scoring_model,
    prompt_version = EXCLUDED.prompt_version;

  UPDATE public.matching_run_candidates c
  SET state = x.state, error_message = x.error_message
  FROM jsonb_to_recordset(COALESCE(p_candidates, '[]'::jsonb))
    AS x(id UUID, state TEXT, error_message TEXT)
  WHERE c.id = x.id
    AND c.run_id = p_run_id
    AND NOT (v_changed_ids ? x.id::TEXT);

  UPDATE public.matching_run_candidates c
  SET
    state = CASE WHEN c.attempts >= 3 THEN 'failed' ELSE 'queued' END,
    error_message = p_changed_reason
  WHERE c.run_id = p_run_id
    AND v_changed_ids ? c.id::TEXT;

  RETURN jsonb_build_object('changed', v_changed_ids);
END;
$$;

REVOKE ALL ON FUNCTION public.finish_matching_batch(UUID, UUID, JSONB, JSONB, JSONB, JSONB, JSONB, TEXT)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.finish_matching_batch(UUID, UUID, JSONB, JSONB, JSONB, JSONB, JSONB, TEXT)
  TO service_role;
