import type { SupabaseClient } from "@supabase/supabase-js";

import type { DbMatch } from "@/types/database";
import {
  type CreateAttendeeMatchInput,
  type CreateMatchInput,
  type Match,
  type MatchStatus,
  toMatch,
} from "@/types/entities";

import { canTransition, MATCH_STATE_MESSAGES } from "./match-state-machine";
import { logPersonActivity } from "./person-activity";
import type { ServiceResult } from "./users.service";

/**
 * Resolve which side of a match is the receiver (the one whose dream is being
 * fulfilled). Used to gate accept/decline to the correct attendee.
 */
export function getReceiverAttendeeId(match: Match): string | null {
  if (match.direction === "a_gives_b") return match.attendeeBId;
  if (match.direction === "b_gives_a") return match.attendeeAId;
  return null;
}

/**
 * Resolve which side of a match is the giver.
 */
export function getGiverAttendeeId(match: Match): string | null {
  if (match.direction === "a_gives_b") return match.attendeeAId;
  if (match.direction === "b_gives_a") return match.attendeeBId;
  return null;
}

export const matchesService = {
  async getMatch(
    supabase: SupabaseClient,
    id: string,
  ): Promise<ServiceResult<Match>> {
    const { data, error } = await supabase
      .from("matches")
      .select("*")
      .eq("id", id)
      .single<DbMatch>();

    if (error) return { data: null, error: error.message };
    return { data: toMatch(data), error: null };
  },

  async getMatchesByEvent(
    supabase: SupabaseClient,
    eventId: string,
  ): Promise<ServiceResult<Match[]>> {
    const { data, error } = await supabase
      .from("matches")
      .select("*")
      .eq("event_id", eventId)
      .order("created_at", { ascending: false })
      .returns<DbMatch[]>();

    if (error) return { data: null, error: error.message };
    return { data: data.map(toMatch), error: null };
  },

  async getMatchesByUser(
    supabase: SupabaseClient,
    userId: string,
  ): Promise<ServiceResult<Match[]>> {
    const { data, error } = await supabase
      .from("matches")
      .select("*")
      .or(`user_a_id.eq.${userId},user_b_id.eq.${userId}`)
      .order("created_at", { ascending: false })
      .returns<DbMatch[]>();

    if (error) return { data: null, error: error.message };
    return { data: data.map(toMatch), error: null };
  },

  async createMatch(
    supabase: SupabaseClient,
    input: CreateMatchInput,
  ): Promise<ServiceResult<Match>> {
    const { data, error } = await supabase
      .from("matches")
      .insert({
        event_id: input.eventId,
        tenant_id: input.tenantId,
        user_a_id: input.userAId,
        user_b_id: input.userBId,
        direction: input.direction,
        status: "pending",
      })
      .select()
      .single<DbMatch>();

    if (error) return { data: null, error: error.message };
    return { data: toMatch(data), error: null };
  },

  async createAttendeeMatch(
    supabase: SupabaseClient,
    input: CreateAttendeeMatchInput,
  ): Promise<ServiceResult<Match>> {
    const { data, error } = await supabase
      .from("matches")
      .insert({
        event_id: input.eventId,
        tenant_id: input.tenantId,
        attendee_a_id: input.attendeeAId,
        attendee_b_id: input.attendeeBId,
        direction: input.direction,
        status: "pending",
        give_id: input.giveId ?? null,
        dream_id: input.dreamId ?? null,
      })
      .select()
      .single<DbMatch>();

    if (error) return { data: null, error: error.message };
    await Promise.all([
      logPersonActivity(supabase, {
        attendeeId: input.attendeeAId,
        eventId: input.eventId,
        kind: "matched",
        otherAttendeeId: input.attendeeBId,
      }),
      logPersonActivity(supabase, {
        attendeeId: input.attendeeBId,
        eventId: input.eventId,
        kind: "matched",
        otherAttendeeId: input.attendeeAId,
      }),
    ]);
    return { data: toMatch(data), error: null };
  },

  async getMatchesByAttendee(
    supabase: SupabaseClient,
    attendeeId: string,
    eventId: string,
  ): Promise<ServiceResult<Match[]>> {
    const { data, error } = await supabase
      .from("matches")
      .select("*")
      .eq("event_id", eventId)
      .or(`attendee_a_id.eq.${attendeeId},attendee_b_id.eq.${attendeeId}`)
      .neq("status", "deleted")
      .order("created_at", { ascending: false })
      .returns<DbMatch[]>();

    if (error) return { data: null, error: error.message };
    return { data: data.map(toMatch), error: null };
  },

  async getAttendeeMatchesByEvent(
    supabase: SupabaseClient,
    eventId: string,
  ): Promise<ServiceResult<Match[]>> {
    const { data, error } = await supabase
      .from("matches")
      .select("*")
      .eq("event_id", eventId)
      .not("attendee_a_id", "is", null)
      .neq("status", "deleted")
      .order("created_at", { ascending: false })
      .returns<DbMatch[]>();

    if (error) return { data: null, error: error.message };
    return { data: data.map(toMatch), error: null };
  },

  /**
   * Guarded state transition. Validates against the match state machine and
   * stamps the appropriate timestamp column on success. All callers should use
   * this, never update `status` directly.
   */
  async transitionStatus(
    supabase: SupabaseClient,
    id: string,
    to: MatchStatus,
  ): Promise<ServiceResult<Match>> {
    const current = await matchesService.getMatch(supabase, id);
    if (current.error || !current.data) {
      return { data: null, error: current.error ?? "Match not found" };
    }

    if (!canTransition(current.data.status, to)) {
      return { data: null, error: MATCH_STATE_MESSAGES.invalidTransition };
    }

    const now = new Date().toISOString();
    const update: Record<string, unknown> = { status: to };
    if (to === "notified") update.notified_at = now;
    if (to === "accepted" || to === "declined") update.responded_at = now;
    if (to === "unlocked") update.unlocked_at = now;

    // Compare-and-set on the status we just read, so two concurrent calls
    // (a double click, a retried request) cannot both transition and fire
    // side effects twice. Zero rows updated means someone else moved it.
    const { data, error } = await supabase
      .from("matches")
      .update(update)
      .eq("id", id)
      .eq("status", current.data.status)
      .select()
      .maybeSingle<DbMatch>();

    if (error) return { data: null, error: error.message };
    if (!data)
      return { data: null, error: MATCH_STATE_MESSAGES.invalidTransition };
    return { data: toMatch(data), error: null };
  },

  async deleteMatch(
    supabase: SupabaseClient,
    id: string,
  ): Promise<ServiceResult<Match>> {
    return matchesService.transitionStatus(supabase, id, "deleted");
  },
};
