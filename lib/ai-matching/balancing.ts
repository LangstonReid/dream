/**
 * Balances an event's matches when a run finishes scoring (FR-MAT-4, FR-MAT-7).
 *
 * Loads every scored pair still waiting for review, the matches people already
 * have, and who is in the room. balance.ts decides, and apply_match_balance
 * saves the result in one transaction. Running it again changes nothing.
 */

import type { SupabaseClient } from "@supabase/supabase-js";

import { type BalanceCandidate, balanceMatches } from "./balance";

/** PostgREST returns at most this many rows per request. */
const PAGE = 1000;

/** Every row of a query, a page at a time. */
async function fetchAll<T>(
  page: (
    from: number,
    to: number,
  ) => PromiseLike<{
    data: T[] | null;
    error: { message: string } | null;
  }>,
): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await page(from, from + PAGE - 1);
    if (error) throw new Error(error.message);
    rows.push(...(data ?? []));
    if ((data ?? []).length < PAGE) return rows;
  }
}

export async function balanceEventMatches(
  supabase: SupabaseClient,
  args: { eventId: string; runId: string },
): Promise<void> {
  const { eventId, runId } = args;

  // The strictness and the limit per person as the event holds them now, so a
  // change an organizer just saved is what the pairs are balanced against.
  const event = await supabase
    .from("events")
    .select("ai_match_surfacing_threshold, ai_max_matches_per_person")
    .eq("id", eventId)
    .single<{
      ai_match_surfacing_threshold: number;
      ai_max_matches_per_person: number;
    }>();
  if (event.error) throw new Error(event.error.message);
  const threshold = event.data.ai_match_surfacing_threshold;
  const maxPerPerson = event.data.ai_max_matches_per_person;

  const [pairs, existing, ready] = await Promise.all([
    fetchAll<{
      id: string;
      attendee_a_id: string | null;
      attendee_b_id: string | null;
      helpfulness_score: number;
      created_at: string;
    }>((from, to) =>
      supabase
        .from("match_suggestions")
        .select(
          "id, attendee_a_id, attendee_b_id, helpfulness_score, created_at",
        )
        .eq("event_id", eventId)
        .eq("pair_state", "pending")
        .eq("verification_status", "passed")
        .not("helpfulness_score", "is", null)
        .not("dream_id", "is", null)
        .not("give_id", "is", null)
        .order("id")
        .range(from, to),
    ),
    fetchAll<{ attendee_a_id: string | null; attendee_b_id: string | null }>(
      (from, to) =>
        supabase
          .from("matches")
          .select("attendee_a_id, attendee_b_id")
          .eq("event_id", eventId)
          // A match someone declined or that was removed does not count toward
          // their 7 or their 3.
          .not("status", "in", '("declined","deleted")')
          .order("id")
          .range(from, to),
    ),
    fetchAll<{ attendee_id: string }>((from, to) =>
      supabase
        .rpc("list_ready_attendees", { p_event_id: eventId })
        .range(from, to),
    ),
  ]);

  const candidates: BalanceCandidate[] = pairs.flatMap((row) =>
    row.attendee_a_id && row.attendee_b_id
      ? [
          {
            id: row.id,
            giverId: row.attendee_a_id,
            dreamerId: row.attendee_b_id,
            score: row.helpfulness_score,
            createdAt: row.created_at,
          },
        ]
      : [],
  );

  const existingMatchCounts = new Map<string, number>();
  for (const match of existing) {
    for (const id of [match.attendee_a_id, match.attendee_b_id]) {
      if (id)
        existingMatchCounts.set(id, (existingMatchCounts.get(id) ?? 0) + 1);
    }
  }

  const result = balanceMatches({
    candidates,
    existingMatchCounts,
    readyAttendeeIds: ready.map((row) => row.attendee_id),
    threshold,
    maxPerPerson,
  });

  const saved = await supabase.rpc("apply_match_balance", {
    p_event_id: eventId,
    p_run_id: runId,
    p_suggestions: result.suggestions.map((row) => ({
      id: row.id,
      shown: row.shown,
      added: row.addedToReachMinimum,
      mutual: row.isMutual,
      band: row.band,
    })),
    p_needs: result.needsManualMatch.map((row) => ({
      attendee_id: row.attendeeId,
      match_count: row.matchCount,
    })),
  });
  if (saved.error) throw new Error(saved.error.message);
}
