import type { SupabaseClient } from "@supabase/supabase-js";

import { AI_MATCH_CALIBRATION } from "@/lib/ai-matching/core";
import type { DbMatchingRun } from "@/types/database";
import { type MatchingRun, toMatchingRun } from "@/types/entities";

import type { ServiceResult } from "./users.service";

const ACTIVE_RUN_STATES = [
  "queued",
  "embedding",
  "retrieving",
  "scoring",
] as const;

export const matchingRunsService = {
  async getRun(
    supabase: SupabaseClient,
    eventId: string,
    runId: string,
  ): Promise<ServiceResult<MatchingRun>> {
    const { data, error } = await supabase
      .from("matching_runs")
      .select("*")
      .eq("id", runId)
      .eq("event_id", eventId)
      .single<DbMatchingRun>();
    if (error) return { data: null, error: error.message };
    return { data: toMatchingRun(data), error: null };
  },

  async getActiveRun(
    supabase: SupabaseClient,
    eventId: string,
  ): Promise<ServiceResult<MatchingRun>> {
    const { data, error } = await supabase
      .from("matching_runs")
      .select("*")
      .eq("event_id", eventId)
      .in("status", [...ACTIVE_RUN_STATES])
      .maybeSingle<DbMatchingRun>();
    if (error) return { data: null, error: error.message };
    return { data: data ? toMatchingRun(data) : null, error: null };
  },

  async createOrGetActiveRun(
    supabase: SupabaseClient,
    eventId: string,
    userId: string,
  ): Promise<ServiceResult<MatchingRun>> {
    const active = await matchingRunsService.getActiveRun(supabase, eventId);
    if (active.error || active.data) return active;

    const { data, error } = await supabase
      .from("matching_runs")
      .insert({
        event_id: eventId,
        created_by: userId,
        prompt_version: AI_MATCH_CALIBRATION.promptVersion,
        embedding_model: AI_MATCH_CALIBRATION.embeddingModel,
        scoring_model: AI_MATCH_CALIBRATION.scoringModel,
      })
      .select()
      .single<DbMatchingRun>();
    if (!error && data) return { data: toMatchingRun(data), error: null };

    const raced = await matchingRunsService.getActiveRun(supabase, eventId);
    return raced.data
      ? raced
      : {
          data: null,
          error: error?.message ?? raced.error ?? "Failed to create run",
        };
  },
};
