-- Server-only database functions are callable by the service role only.
--
-- These functions drive matching and account lookup. The app calls them with
-- the service-role client, and earlier migrations meant them to be
-- service-role only: each ran `REVOKE ALL ... FROM PUBLIC` and
-- `GRANT EXECUTE ... TO service_role`. That is not enough on Supabase, which
-- also grants new functions to `anon` and `authenticated` directly, and
-- revoking from PUBLIC does not remove those grants. As a result anyone with
-- the public site key could call them:
--   auth_user_id_for_email      tells whether an address has an account and
--                               returns its user id
--   recover_stuck_matching_runs fails matching runs that look idle, in every
--                               tenant
--   list_ready_attendees,
--   count_ready_attendees       read an event's attendees by event id, which is
--                               in every public join link
--   the claim, release, retrieve, save and apply functions, which move matching
--   work along
--
-- Revoking from every role and granting back to the service role fixes all
-- overloads by name, so it does not depend on the exact signatures. Safe to run
-- again. Functions the browser legitimately calls (my_sessions,
-- revoke_my_session, the helpers row level security uses, and the
-- organizer-checked ones) are not touched.
--
-- To undo: GRANT EXECUTE ON FUNCTION <name> TO anon, authenticated for the
-- function that needs it back.

DO $$
DECLARE
  f RECORD;
BEGIN
  FOR f IN
    SELECT p.oid::regprocedure AS sig
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname = ANY (ARRAY[
        'auth_user_id_for_email',
        'recover_stuck_matching_runs',
        'list_ready_attendees',
        'count_ready_attendees',
        'claim_matching_candidates',
        'claim_explanation_batch',
        'release_explanation_claims',
        'retrieve_matching_candidates',
        'save_attendee_explanations',
        'apply_match_balance',
        'record_ai_spend'
      ])
  LOOP
    EXECUTE format(
      'REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated', f.sig);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role', f.sig);
  END LOOP;
END
$$;
