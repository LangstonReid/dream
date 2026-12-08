import type { SupabaseClient } from "@supabase/supabase-js";

import { fetchAll } from "@/lib/ai-matching/paging";
import type { DbMatchSuggestion } from "@/types/database";
import {
  type CreateMatchSuggestionInput,
  type MatchSuggestion,
  type SuggestionStatus,
  toMatchSuggestion,
} from "@/types/entities";

import type { ServiceResult } from "./users.service";

export const matchSuggestionsService = {
  async getSuggestion(
    supabase: SupabaseClient,
    id: string,
  ): Promise<ServiceResult<MatchSuggestion>> {
    const { data, error } = await supabase
      .from("match_suggestions")
      .select("*")
      .eq("id", id)
      .single<DbMatchSuggestion>();

    if (error) return { data: null, error: error.message };
    return { data: toMatchSuggestion(data), error: null };
  },

  async getSuggestionsByEvent(
    supabase: SupabaseClient,
    eventId: string,
    status?: SuggestionStatus,
  ): Promise<ServiceResult<MatchSuggestion[]>> {
    // Read a page at a time: one request returns at most 1,000 rows, and a big
    // event has more suggestions than that.
    try {
      const rows = await fetchAll<DbMatchSuggestion>((from, to) => {
        let query = supabase
          .from("match_suggestions")
          .select("*")
          .eq("event_id", eventId);
        if (status) query = query.eq("status", status);
        return query
          .order("created_at", { ascending: false })
          .order("id")
          .range(from, to);
      });
      return { data: rows.map(toMatchSuggestion), error: null };
    } catch (error) {
      return {
        data: null,
        error:
          error instanceof Error
            ? error.message
            : "Could not load suggestions.",
      };
    }
  },

  async createSuggestion(
    supabase: SupabaseClient,
    input: CreateMatchSuggestionInput,
  ): Promise<ServiceResult<MatchSuggestion>> {
    const { data, error } = await supabase
      .from("match_suggestions")
      .insert({
        event_id: input.eventId,
        user_a_id: input.userAId ?? null,
        user_b_id: input.userBId ?? null,
        attendee_a_id: input.attendeeAId ?? null,
        attendee_b_id: input.attendeeBId ?? null,
        reasoning: input.reasoning ?? null,
        dream_id: input.dreamId ?? null,
        give_id: input.giveId ?? null,
        helpfulness_score: input.helpfulnessScore ?? null,
        triggering_lens: input.triggeringLens ?? null,
        one_line_explanation:
          input.oneLineExplanation ?? input.reasoning ?? null,
        pair_state: "pending",
        status: "pending_review",
      })
      .select()
      .single<DbMatchSuggestion>();

    if (error) return { data: null, error: error.message };
    return { data: toMatchSuggestion(data), error: null };
  },

  async updateSuggestionStatus(
    supabase: SupabaseClient,
    id: string,
    status: SuggestionStatus,
  ): Promise<ServiceResult<MatchSuggestion>> {
    const pairState =
      status === "approved"
        ? "accepted"
        : status === "rejected"
          ? "denied"
          : "pending";
    const { data, error } = await supabase
      .from("match_suggestions")
      .update({ status, pair_state: pairState })
      .eq("id", id)
      .select()
      .single<DbMatchSuggestion>();

    if (error) return { data: null, error: error.message };
    return { data: toMatchSuggestion(data), error: null };
  },

  async listPendingByEvent(
    supabase: SupabaseClient,
    eventId: string,
  ): Promise<ServiceResult<MatchSuggestion[]>> {
    const { data, error } = await supabase
      .from("match_suggestions")
      .select("*")
      .eq("event_id", eventId)
      .eq("pair_state", "pending")
      .order("helpfulness_score", { ascending: false })
      .returns<DbMatchSuggestion[]>();

    if (error) return { data: null, error: error.message };
    return { data: data.map(toMatchSuggestion), error: null };
  },

  async listSurfacedByEvent(
    supabase: SupabaseClient,
    eventId: string,
    threshold: number,
  ): Promise<ServiceResult<MatchSuggestion[]>> {
    const { data, error } = await supabase
      .from("match_suggestions")
      .select("*")
      .eq("event_id", eventId)
      .eq("pair_state", "pending")
      .eq("verification_status", "passed")
      // Balanced pairs are shown by the flag (FR-MAT-4, FR-MAT-7). Pairs from
      // before balancing have no flag and are shown by score, as they were.
      .or(
        `shown.eq.true,and(shown.is.null,helpfulness_score.gte.${Math.trunc(threshold)})`,
      )
      .order("helpfulness_score", { ascending: false })
      .order("created_at", { ascending: true })
      .returns<DbMatchSuggestion[]>();

    if (error) return { data: null, error: error.message };
    return { data: data.map(toMatchSuggestion), error: null };
  },

  async insertPendingBatch(
    supabase: SupabaseClient,
    eventId: string,
    rows: Array<{
      attendeeAId: string;
      attendeeBId: string;
      reasoning?: string | null;
      confidence?: number | null;
      giveDescription?: string | null;
      dreamDescription?: string | null;
      dreamId?: string | null;
      giveId?: string | null;
      triggeringLens?: string | null;
      oneLineExplanation?: string | null;
    }>,
  ): Promise<ServiceResult<MatchSuggestion[]>> {
    if (rows.length === 0) return { data: [], error: null };

    const { data, error } = await supabase
      .from("match_suggestions")
      .insert(
        rows.map((r) => ({
          event_id: eventId,
          attendee_a_id: r.attendeeAId,
          attendee_b_id: r.attendeeBId,
          reasoning: r.reasoning ?? null,
          confidence: r.confidence ?? null,
          helpfulness_score: r.confidence ?? null,
          give_description: r.giveDescription ?? null,
          dream_description: r.dreamDescription ?? null,
          dream_id: r.dreamId ?? null,
          give_id: r.giveId ?? null,
          triggering_lens: r.triggeringLens ?? null,
          one_line_explanation: r.oneLineExplanation ?? r.reasoning ?? null,
          pair_state: "pending",
          status: "pending_review" as const,
        })),
      )
      .select()
      .returns<DbMatchSuggestion[]>();

    if (error) return { data: null, error: error.message };
    return { data: data.map(toMatchSuggestion), error: null };
  },
};
