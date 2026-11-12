import type { SupabaseClient } from "@supabase/supabase-js";

import { AI_MATCH_CALIBRATION } from "@/lib/ai-matching/core";
import {
  evaluateRunAllowance,
  type RunAllowance,
  type RunRefusal,
  runWindowStart,
} from "@/lib/ai-matching/run-allowance";
import type { DbMatchingRun } from "@/types/database";
import { type MatchingRun, toMatchingRun } from "@/types/entities";

import type { ServiceResult } from "./users.service";

const ACTIVE_RUN_STATES = [
  "queued",
  "embedding",
  "retrieving",
  "scoring",
  "explaining",
] as const;

/** A start request the readiness gate or the run limit turned away. */
export type StartRunResult = ServiceResult<MatchingRun> & {
  refusal?: RunRefusal;
};

export const matchingRunsService = {
  /**
   * Ready attendees and completed runs in the rolling window, decided by
   * `evaluateRunAllowance`. `admin` is the service-role client: the ready
   * count is a service-role function and the caller has already been
   * authorized for the event.
   */
  async getRunAllowance(
    admin: SupabaseClient,
    eventId: string,
    now: Date = new Date(),
  ): Promise<ServiceResult<RunAllowance>> {
    const [ready, runs, event] = await Promise.all([
      admin.rpc("count_ready_attendees", { p_event_id: eventId }),
      admin
        .from("matching_runs")
        .select("completed_at")
        .eq("event_id", eventId)
        .eq("status", "completed")
        .gt("completed_at", runWindowStart(now).toISOString())
        .returns<Array<{ completed_at: string | null }>>(),
      admin
        .from("events")
        .select("status")
        .eq("id", eventId)
        .maybeSingle<{ status: string }>(),
    ]);
    if (ready.error) return { data: null, error: ready.error.message };
    if (event.error) return { data: null, error: event.error.message };
    if (runs.error) return { data: null, error: runs.error.message };
    return {
      data: evaluateRunAllowance({
        readyCount: ready.data ?? 0,
        completedAt: (runs.data ?? []).flatMap((row) =>
          row.completed_at ? [row.completed_at] : [],
        ),
        now,
        eventClosed: event.data?.status === "archived",
      }),
      error: null,
    };
  },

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

  /** The event's newest run, finished or not, for the progress panel. */
  async getLatestRun(
    supabase: SupabaseClient,
    eventId: string,
  ): Promise<ServiceResult<MatchingRun | null>> {
    const { data, error } = await supabase
      .from("matching_runs")
      .select("*")
      .eq("event_id", eventId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle<DbMatchingRun>();
    if (error) return { data: null, error: error.message };
    return { data: data ? toMatchingRun(data) : null, error: null };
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

  /**
   * Returns the event's active run, or starts one. A run already in progress
   * is resumed and not gated. A new run needs 20 ready attendees and a free
   * slot in the 7 day window (FR-MAT-1, FR-MAT-2). The one-active-run index
   * keeps two simultaneous starts from creating two runs.
   */
  async createOrGetActiveRun(
    supabase: SupabaseClient,
    admin: SupabaseClient,
    eventId: string,
    userId: string,
  ): Promise<StartRunResult> {
    const active = await matchingRunsService.getActiveRun(supabase, eventId);
    if (active.error || active.data) return active;

    const allowance = await matchingRunsService.getRunAllowance(admin, eventId);
    if (allowance.error || !allowance.data) {
      return { data: null, error: allowance.error ?? "Readiness unavailable" };
    }
    if (allowance.data.refusal) {
      return {
        data: null,
        error: allowance.data.refusal,
        refusal: allowance.data.refusal,
      };
    }

    // The admin client: no policy lets a signed-in user insert a run, so this
    // is the only way one is created, and only after the checks above.
    const { data, error } = await admin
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
