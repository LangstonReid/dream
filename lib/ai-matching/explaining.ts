/**
 * The run stage that writes attendee explanations (FR-MAT-8).
 *
 * After balancing, every pair the organizer is asked to review needs a note.
 * Each step claims a few pairs, asks the model for their notes in one call,
 * and saves the ones that pass explanation.ts. A pair is claimed by one worker
 * at a time and tried at most 3 times, so a retry or an overlapping tick never
 * writes or pays for the same note twice. Spend counts against the run's cap.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import type OpenAI from "openai";

import { PHRASING_MODEL, PHRASING_REASONING } from "@/lib/ai/models";
import { MATCHING_CONCURRENCY } from "./core";
import { assertBudget, recordUsage } from "./cost";
import {
  buildExplanationMessages,
  EXPLANATION_BATCH_SIZE,
  EXPLANATION_RESPONSE_SCHEMA,
  type ExplanationInput,
  type ExplanationOutput,
  firstName,
  validateExplanations,
} from "./explanation";

/** Batches written at once, matching the scoring stage. */
const EXPLANATION_CONCURRENCY = MATCHING_CONCURRENCY;

interface ClaimedPair {
  id: string;
  /** The person whose Give is offered. */
  attendee_a_id: string | null;
  /** The person whose Dream is asked. */
  attendee_b_id: string | null;
  helpfulness_score: number | null;
  give_description: string | null;
  dream_description: string | null;
}

/** Shown pairs that still have no note and have tries left. */
export async function countUnexplained(
  supabase: SupabaseClient,
  eventId: string,
): Promise<number> {
  const { count, error } = await supabase
    .from("match_suggestions")
    .select("id", { count: "exact", head: true })
    .eq("event_id", eventId)
    .eq("pair_state", "pending")
    .eq("shown", true)
    .is("attendee_explanation", null)
    .lt("explanation_attempts", 3);
  if (error) throw new Error(error.message);
  return count ?? 0;
}

async function release(
  supabase: SupabaseClient,
  ids: string[],
  refund: boolean,
): Promise<void> {
  if (ids.length === 0) return;
  await supabase.rpc("release_explanation_claims", {
    p_ids: ids,
    p_refund: refund,
  });
}

async function firstNames(
  supabase: SupabaseClient,
  attendeeIds: string[],
): Promise<Map<string, string | null>> {
  const names = new Map<string, string | null>();
  if (attendeeIds.length === 0) return names;
  const [attendees, profiles] = await Promise.all([
    supabase.from("event_attendees").select("id, name").in("id", attendeeIds),
    supabase
      .from("attendee_profiles")
      .select("attendee_id, full_name")
      .in("attendee_id", attendeeIds),
  ]);
  for (const row of attendees.data ?? []) {
    names.set(row.id, firstName(row.name));
  }
  for (const row of profiles.data ?? []) {
    const name = firstName(row.full_name);
    if (name) names.set(row.attendee_id, name);
  }
  return names;
}

/** Claims one batch, writes its notes, saves what passed. Returns how many were saved. */
async function explainOneBatch(
  supabase: SupabaseClient,
  openai: OpenAI,
  run: { id: string; event_id: string },
): Promise<number> {
  // Returns how many pairs this batch claimed; 0 means none were free to take.
  // Stop before claiming anything once this run has spent its cap.
  await assertBudget(supabase, { eventId: run.event_id, runId: run.id });

  const claim = await supabase.rpc("claim_explanation_batch", {
    p_event_id: run.event_id,
    p_limit: EXPLANATION_BATCH_SIZE,
  });
  if (claim.error) throw new Error(claim.error.message);
  const pairs = (claim.data ?? []) as ClaimedPair[];
  if (pairs.length === 0) return 0;
  const claimedIds = pairs.map((pair) => pair.id);

  try {
    const people = [
      ...new Set(
        pairs.flatMap((pair) =>
          [pair.attendee_a_id, pair.attendee_b_id].filter(
            (id): id is string => id !== null,
          ),
        ),
      ),
    ];
    const names = await firstNames(supabase, people);
    const inputs: ExplanationInput[] = pairs.map((pair) => ({
      id: pair.id,
      score: pair.helpfulness_score ?? 0,
      makerName: pair.attendee_a_id
        ? (names.get(pair.attendee_a_id) ?? null)
        : null,
      catcherName: pair.attendee_b_id
        ? (names.get(pair.attendee_b_id) ?? null)
        : null,
      giveText: pair.give_description ?? "",
      dreamText: pair.dream_description ?? "",
    }));

    const completion = await openai.chat.completions.create({
      model: PHRASING_MODEL,
      reasoning_effort: PHRASING_REASONING,
      temperature: 0.2,
      messages: buildExplanationMessages(inputs),
      response_format: {
        type: "json_schema",
        json_schema: EXPLANATION_RESPONSE_SCHEMA,
      },
      max_completion_tokens: 1500,
    });
    await recordUsage(supabase, {
      eventId: run.event_id,
      runId: run.id,
      purpose: "explanation",
      model: PHRASING_MODEL,
      usage: completion.usage,
    });

    let outputs: ExplanationOutput[] = [];
    try {
      const parsed = JSON.parse(
        completion.choices[0]?.message?.content ?? "{}",
      ) as { explanations?: ExplanationOutput[] };
      outputs = parsed.explanations ?? [];
    } catch {
      // Unreadable output: nothing is saved and every pair keeps its try.
    }
    const valid = validateExplanations(outputs, inputs);

    if (valid.size > 0) {
      const saved = await supabase.rpc("save_attendee_explanations", {
        p_items: [...valid].map(([id, note]) => ({
          id,
          explanation: note.summary,
          talking_point: note.talkingPoint,
        })),
      });
      if (saved.error) throw new Error(saved.error.message);
    }
    // The model was paid, so a rejected note keeps its try. It is asked again
    // until it has had 3.
    await release(
      supabase,
      claimedIds.filter((id) => !valid.has(id)),
      false,
    );
    return pairs.length;
  } catch (error) {
    // The call never produced a note, so the try is given back.
    await release(supabase, claimedIds, true);
    throw error;
  }
}

/** One round of batches written at once. Returns how many pairs still need a note. */
async function writeOneRound(
  supabase: SupabaseClient,
  openai: OpenAI,
  run: { id: string; event_id: string },
): Promise<number> {
  const results = await Promise.allSettled(
    Array.from({ length: Math.max(1, EXPLANATION_CONCURRENCY) }, () =>
      explainOneBatch(supabase, openai, run),
    ),
  );
  const failure = results.find(
    (result): result is PromiseRejectedResult => result.status === "rejected",
  );
  if (failure) throw failure.reason;
  return countUnexplained(supabase, run.event_id);
}

/**
 * Writes the notes for pairs that were revealed after the run finished, when
 * an organizer changed the strictness or the limit per person. The run is
 * already complete, so this never touches the run row: moving its finish time
 * would shift the 7 day window (FR-MAT-2). Stops at the time budget, or when
 * the run's spend cap or a model error ends it, and the next run picks up
 * what is left.
 */
export async function writeMissingExplanations(
  supabase: SupabaseClient,
  openai: OpenAI,
  run: { id: string; event_id: string },
  timeBudgetMs = 45_000,
): Promise<number> {
  const deadline = Date.now() + timeBudgetMs;
  let remaining = await countUnexplained(supabase, run.event_id);
  while (remaining > 0 && Date.now() < deadline) {
    const before = remaining;
    remaining = await writeOneRound(supabase, openai, run);
    // Nothing written this round (every pair had used its tries): stop.
    if (remaining >= before) break;
  }
  return remaining;
}

/** Time left for batches already under way when a step stops taking new ones. */
const EXPLANATION_SETTLE_MS = 15_000;
/** Empty claims in a row, half a second apart, before a worker gives up. */
const EXPLANATION_IDLE_RETRIES = 20;

/**
 * One step of the explaining stage. Every worker takes its next batch as soon
 * as it is free, until no pair is left or the time budget is nearly spent. It
 * ends the run when no pair is left to write, and leaves it in this stage
 * otherwise.
 */
export async function advanceExplanations(
  supabase: SupabaseClient,
  openai: OpenAI,
  run: { id: string; event_id: string },
  deadline: number = Date.now(),
): Promise<void> {
  const stopClaimingAt = deadline - EXPLANATION_SETTLE_MS;
  let failed = false;
  let failure: unknown;
  const worker = async (): Promise<void> => {
    let idle = 0;
    try {
      do {
        const claimed = await explainOneBatch(supabase, openai, run);
        if (claimed > 0) {
          idle = 0;
          continue;
        }
        // An empty claim can mean other workers hold the last pairs. Stop only
        // when none are left to write, or nothing has come free for a while.
        if (
          (await countUnexplained(supabase, run.event_id)) === 0 ||
          ++idle >= EXPLANATION_IDLE_RETRIES
        ) {
          return;
        }
        await new Promise((resolve) => setTimeout(resolve, 500));
      } while (!failed && Date.now() < stopClaimingAt);
    } catch (error) {
      if (!failed) {
        failed = true;
        failure = error;
      }
    }
  };
  await Promise.all(
    Array.from({ length: Math.max(1, EXPLANATION_CONCURRENCY) }, worker),
  );
  if (failed) throw failure;
  const remaining = await countUnexplained(supabase, run.event_id);
  const now = new Date().toISOString();
  const update = await supabase
    .from("matching_runs")
    .update(
      remaining === 0
        ? { status: "completed", completed_at: now, error_message: null }
        : { updated_at: now },
    )
    .eq("id", run.id);
  if (update.error) throw new Error(update.error.message);
}
