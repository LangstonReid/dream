import type { SupabaseClient } from "@supabase/supabase-js";
import type OpenAI from "openai";
import { SCORING_REASONING } from "@/lib/ai/models";
import { getOpenAI } from "@/lib/clients/openai";
import { OpenAIDisabledError } from "@/lib/clients/openai-fetch";
import { eventClosed } from "@/lib/copy/event-closed";
import type {
  DbMatchingFeedbackLog,
  DbMatchingRun,
  TriggeringLens,
} from "@/types/database";
import { type MatchingRun, toMatchingRun } from "@/types/entities";
import { balanceEventMatches } from "./balancing";
import { groupCandidateUpdates } from "./candidate-updates";
import {
  AI_MATCH_CALIBRATION,
  apiRefusal,
  buildMatchingText,
  DROP_REASON,
  dropReason,
  hashMatchingText,
  isSingleDreamBatch,
  MATCHING_CONCURRENCY,
  runHasFailed,
  type ScoredCandidateOutput,
  type ScoredPairOutput,
  type ScoringCandidate,
  selectFeedbackExamples,
  validateScoredPairs,
} from "./core";
import {
  assertBudget,
  BudgetExceededError,
  loadBudgetCents,
  recordUsage,
  sumUsage,
} from "./cost";
import { advanceExplanations, countUnexplained } from "./explaining";
import { fetchAll } from "./paging";
import { withoutPending } from "./pending";
import {
  buildScoringMessages,
  buildVerificationMessages,
  COMPATIBILITY_RESPONSE_SCHEMA,
  type CompatibilityOutput,
  type PromptCandidate,
  type PromptFeedbackExample,
  SCORING_RESPONSE_SCHEMA,
} from "./prompt";

interface EventContext {
  id: string;
  category: string | null;
  location: string | null;
  ai_match_surfacing_threshold: number;
  demographics_in_matching: boolean;
}

interface ProfileContext {
  attendee_id: string;
  occupation: string | null;
  one_liner: string | null;
  /** Only populated when the event has opted demographics into matching. */
  location: string | null;
}

interface DreamRow {
  id: string;
  attendee_id: string | null;
  description: string;
  category: string | null;
  tags: string[] | null;
}

interface GiveRow extends DreamRow {}

interface CandidateRow {
  id: string;
  run_id: string;
  event_id: string;
  dream_id: string;
  give_id: string;
  dream_attendee_id: string;
  give_attendee_id: string;
  retrieval_score: number;
  dream_text_hash: string;
  give_text_hash: string;
  state: "queued" | "processing" | "completed" | "failed" | "skipped";
  attempts: number;
}

export interface LoadedContext {
  event: EventContext;
  dreams: DreamRow[];
  gives: GiveRow[];
  profiles: Map<string, ProfileContext>;
}

interface EmbeddingSource {
  eventId: string;
  sourceKind: "dream" | "give";
  sourceId: string;
  attendeeId: string;
  text: string;
  textHash: string;
}

const EMBEDDING_BATCH_SIZE = 100;

function sanitizeError(error: unknown): string {
  const message =
    error instanceof Error ? error.message : "Unknown matching error";
  return message.replace(/[\r\n]+/g, " ").slice(0, 500);
}

export async function loadContext(
  supabase: SupabaseClient,
  eventId: string,
): Promise<LoadedContext> {
  // Every list that grows with the event is read a page at a time: one request
  // returns at most 1,000 rows and says nothing when it cuts a list short.
  const [eventResult, dreams, gives, profiles, pending] = await Promise.all([
    supabase
      .from("events")
      .select(
        "id, category, location, ai_match_surfacing_threshold, demographics_in_matching",
      )
      .eq("id", eventId)
      .single<EventContext>(),
    fetchAll<DreamRow>((from, to) =>
      supabase
        .from("dreams")
        .select("id, attendee_id, description, category, tags")
        .eq("event_id", eventId)
        .not("attendee_id", "is", null)
        .order("id")
        .range(from, to),
    ),
    fetchAll<GiveRow>((from, to) =>
      supabase
        .from("gives")
        .select("id, attendee_id, description, category, tags")
        .eq("event_id", eventId)
        .not("attendee_id", "is", null)
        .order("id")
        .range(from, to),
    ),
    fetchAll<Omit<ProfileContext, "location">>((from, to) =>
      supabase
        .from("attendee_profiles")
        .select("attendee_id, occupation, one_liner")
        .eq("event_id", eventId)
        .order("attendee_id")
        .range(from, to),
    ),
    fetchAll<{ id: string }>((from, to) =>
      supabase
        .from("event_attendees")
        .select("id")
        .eq("event_id", eventId)
        .eq("email_verified", false)
        .order("id")
        .range(from, to),
    ),
  ]);

  if (eventResult.error || !eventResult.data) {
    throw new Error(eventResult.error?.message ?? "Event not found");
  }
  const pendingIds = new Set(pending.map((row) => row.id));

  // Demographics feed the matcher only when the event has opted in. Off by
  // default and not exposed in the UI; see 20260918000006.
  const locations = new Map<string, string | null>();
  if (eventResult.data.demographics_in_matching) {
    const demo = await fetchAll<{
      attendee_id: string;
      location: string | null;
    }>((from, to) =>
      supabase
        .from("attendee_demographics")
        .select("attendee_id, location")
        .eq("event_id", eventId)
        .order("attendee_id")
        .range(from, to),
    );
    for (const row of demo) locations.set(row.attendee_id, row.location);
  }

  return {
    event: eventResult.data,
    dreams: withoutPending(dreams, pendingIds),
    gives: withoutPending(gives, pendingIds),
    profiles: new Map(
      profiles.map((profile) => [
        profile.attendee_id,
        { ...profile, location: locations.get(profile.attendee_id) ?? null },
      ]),
    ),
  };
}

function sourceText(
  context: LoadedContext,
  sourceKind: "dream" | "give",
  source: DreamRow | GiveRow,
): string {
  const profile = source.attendee_id
    ? context.profiles.get(source.attendee_id)
    : undefined;
  return buildMatchingText({
    kind: sourceKind,
    description: source.description,
    category: source.category,
    tags: source.tags,
    occupation: profile?.occupation,
    oneLiner: profile?.one_liner,
    location: profile?.location,
    eventCategory: context.event.category,
    eventLocation: context.event.location,
  });
}

function embeddingSources(context: LoadedContext): EmbeddingSource[] {
  const dreams = context.dreams.flatMap((dream): EmbeddingSource[] => {
    if (!dream.attendee_id) return [];
    const text = sourceText(context, "dream", dream);
    return [
      {
        eventId: context.event.id,
        sourceKind: "dream",
        sourceId: dream.id,
        attendeeId: dream.attendee_id,
        text,
        textHash: hashMatchingText(text),
      },
    ];
  });
  const gives = context.gives.flatMap((give): EmbeddingSource[] => {
    if (!give.attendee_id) return [];
    const text = sourceText(context, "give", give);
    return [
      {
        eventId: context.event.id,
        sourceKind: "give",
        sourceId: give.id,
        attendeeId: give.attendee_id,
        text,
        textHash: hashMatchingText(text),
      },
    ];
  });
  return [...dreams, ...gives];
}

async function advanceEmbeddings(
  supabase: SupabaseClient,
  openai: OpenAI,
  run: DbMatchingRun,
): Promise<void> {
  const context = await loadContext(supabase, run.event_id);
  const sources = embeddingSources(context);
  // All of the event's embeddings, not the first 1,000: a cut-short list would
  // make the rest look missing, and they would be embedded again at every step.
  const existing = await fetchAll<{
    source_kind: "dream" | "give";
    dream_id: string | null;
    give_id: string | null;
    text_hash: string;
  }>((from, to) =>
    supabase
      .from("matching_embeddings")
      .select("source_kind, dream_id, give_id, text_hash")
      .eq("event_id", run.event_id)
      .order("id")
      .range(from, to),
  );

  const existingHashes = new Map(
    existing.map((row) => [
      `${row.source_kind}:${row.dream_id ?? row.give_id}`,
      row.text_hash,
    ]),
  );
  const stale = sources.filter(
    (source) =>
      existingHashes.get(`${source.sourceKind}:${source.sourceId}`) !==
      source.textHash,
  );

  if (stale.length === 0) {
    const update = await supabase
      .from("matching_runs")
      .update({ status: "retrieving", error_message: null })
      .eq("id", run.id);
    if (update.error) throw new Error(update.error.message);
    return;
  }

  await assertBudget(supabase, { eventId: run.event_id, runId: run.id });
  const batch = stale.slice(0, EMBEDDING_BATCH_SIZE);
  const response = await openai.embeddings.create({
    model: AI_MATCH_CALIBRATION.embeddingModel,
    input: batch.map((source) => source.text),
  });
  await recordUsage(supabase, {
    eventId: run.event_id,
    runId: run.id,
    purpose: "embedding",
    model: AI_MATCH_CALIBRATION.embeddingModel,
    usage: response.usage,
  });
  const vectors = response.data.toSorted(
    (left, right) => left.index - right.index,
  );
  if (vectors.length !== batch.length) {
    throw new Error("Embedding response count did not match the request");
  }

  const rows = batch.map((source, index) => ({
    event_id: source.eventId,
    source_kind: source.sourceKind,
    dream_id: source.sourceKind === "dream" ? source.sourceId : null,
    give_id: source.sourceKind === "give" ? source.sourceId : null,
    attendee_id: source.attendeeId,
    text_hash: source.textHash,
    embedding: JSON.stringify(vectors[index]?.embedding ?? []),
  }));
  const dreamRows = rows.filter((row) => row.dream_id);
  const giveRows = rows.filter((row) => row.give_id);
  const results = await Promise.all([
    dreamRows.length
      ? supabase
          .from("matching_embeddings")
          .upsert(dreamRows, { onConflict: "dream_id" })
      : Promise.resolve({ error: null }),
    giveRows.length
      ? supabase
          .from("matching_embeddings")
          .upsert(giveRows, { onConflict: "give_id" })
      : Promise.resolve({ error: null }),
  ]);
  const failed = results.find((result) => result.error);
  if (failed?.error) throw new Error(failed.error.message);
}

async function advanceRetrieval(
  supabase: SupabaseClient,
  run: DbMatchingRun,
): Promise<void> {
  // One SQL statement against the HNSW index does the whole nearest-neighbour
  // search, re-rank and exclusion pass. See retrieve_matching_candidates in
  // 20260918000008_matching_scale.sql. Nothing is loaded into Node.
  const { data, error } = await supabase.rpc("retrieve_matching_candidates", {
    p_run_id: run.id,
    p_event_id: run.event_id,
    p_per_dream: AI_MATCH_CALIBRATION.candidatesPerDream,
  });
  if (error) throw new Error(error.message);
  const inserted = typeof data === "number" ? data : 0;

  const { count } = await supabase
    .from("matching_run_candidates")
    .select("id", { count: "exact", head: true })
    .eq("run_id", run.id);
  const total = count ?? inserted;

  // Nothing new to score (every pair was scored before): the run ends here, but
  // the pairs still need balancing against the event's current strictness.
  let nextStatus: "scoring" | "explaining" | "completed" = "scoring";
  if (total === 0) {
    await balanceEventMatches(supabase, {
      eventId: run.event_id,
      runId: run.id,
    });
    nextStatus =
      (await countUnexplained(supabase, run.event_id)) > 0
        ? "explaining"
        : "completed";
  }

  const update = await supabase
    .from("matching_runs")
    .update({
      status: nextStatus,
      total_candidates: total,
      completed_at:
        nextStatus === "completed" ? new Date().toISOString() : null,
      error_message: null,
    })
    .eq("id", run.id);
  if (update.error) throw new Error(update.error.message);
}

function promptContext(context: LoadedContext, attendeeId: string): string {
  const profile = context.profiles.get(attendeeId);
  return [
    profile?.occupation,
    profile?.one_liner,
    profile?.location,
    context.event.category,
    context.event.location,
  ]
    .filter((value): value is string => Boolean(value))
    .join("; ");
}

async function countCandidates(
  supabase: SupabaseClient,
  runId: string,
  states: CandidateRow["state"][],
): Promise<number> {
  const { count, error } = await supabase
    .from("matching_run_candidates")
    .select("id", { count: "exact", head: true })
    .eq("run_id", runId)
    .in("state", states);
  if (error) throw new Error(error.message);
  return count ?? 0;
}

/**
 * Light progress for the organizer's screen while scoring is under way: how
 * many pairs have settled. It never changes the run's status, so it is safe to
 * call on a timer; only updateRunProgress ends scoring.
 */
async function reportScoringProgress(
  supabase: SupabaseClient,
  runId: string,
): Promise<void> {
  const settled = await countCandidates(supabase, runId, [
    "completed",
    "failed",
    "skipped",
  ]);
  await supabase
    .from("matching_runs")
    .update({ processed_candidates: settled })
    .eq("id", runId);
}

/**
 * Progress bookkeeping. While candidates are still queued or processing this
 * is three cheap COUNT queries. Only when the last candidate settles does it
 * pull the run's pairs to compute persisted and surfaced totals.
 */
async function updateRunProgress(
  supabase: SupabaseClient,
  run: DbMatchingRun,
  threshold: number,
): Promise<void> {
  const [terminal, failedCount, active] = await Promise.all([
    countCandidates(supabase, run.id, ["completed", "failed", "skipped"]),
    countCandidates(supabase, run.id, ["failed"]),
    countCandidates(supabase, run.id, ["queued", "processing"]),
  ]);

  if (active > 0) {
    const update = await supabase
      .from("matching_runs")
      .update({ status: "scoring", processed_candidates: terminal })
      .eq("id", run.id);
    if (update.error) throw new Error(update.error.message);
    return;
  }

  const [candidateRows, suggestionRows] = await Promise.all([
    fetchAll<{ dream_id: string; give_id: string }>((from, to) =>
      supabase
        .from("matching_run_candidates")
        .select("dream_id, give_id")
        .eq("run_id", run.id)
        .order("id")
        .range(from, to),
    ),
    fetchAll<{
      dream_id: string | null;
      give_id: string | null;
      helpfulness_score: number;
      verification_status: "not_required" | "passed" | "failed";
    }>((from, to) =>
      supabase
        .from("match_suggestions")
        .select("dream_id, give_id, helpfulness_score, verification_status")
        .eq("event_id", run.event_id)
        .eq("pair_state", "pending")
        .not("helpfulness_score", "is", null)
        .order("id")
        .range(from, to),
    ),
  ]);

  const runPairs = new Set(
    candidateRows.map((row) => `${row.dream_id}:${row.give_id}`),
  );
  const suggestions = suggestionRows.filter(
    (row) =>
      row.dream_id &&
      row.give_id &&
      runPairs.has(`${row.dream_id}:${row.give_id}`),
  );
  const surfaced = suggestions.filter(
    (row) =>
      row.verification_status === "passed" &&
      row.helpfulness_score >= threshold,
  ).length;
  const failed = runHasFailed(failedCount, terminal);
  if (failedCount > 0 && !failed) {
    console.warn(
      JSON.stringify({
        log: "matching_pairs_failed",
        runId: run.id,
        failed: failedCount,
        total: terminal,
        note: "within the allowed share, run continues",
      }),
    );
  }
  // Scoring is done: cap each person at 7, bring anyone under 3 up from the
  // next band down, and list who still needs a manual match (FR-MAT-4).
  let finalStatus: "failed" | "explaining" | "completed" = "failed";
  if (!failed) {
    await balanceEventMatches(supabase, {
      eventId: run.event_id,
      runId: run.id,
    });
    // The pairs to show are decided; each still needs its attendee note.
    finalStatus =
      (await countUnexplained(supabase, run.event_id)) > 0
        ? "explaining"
        : "completed";
  } else {
    // A batch failed, but the pairs scored before it are still listed for the
    // organizer. Balance them too, or they would show with no cap and no manual
    // match list. The run stays failed whatever happens here.
    try {
      await balanceEventMatches(supabase, {
        eventId: run.event_id,
        runId: run.id,
      });
    } catch (error) {
      console.error(`Balancing a failed run ${run.id} did not finish:`, error);
    }
  }
  const update = await supabase
    .from("matching_runs")
    .update({
      status: finalStatus,
      processed_candidates: terminal,
      persisted_candidates: suggestions.length,
      surfaced_candidates: surfaced,
      completed_at:
        finalStatus === "explaining" ? null : new Date().toISOString(),
      error_message: failed ? "One or more candidate batches failed." : null,
    })
    .eq("id", run.id);
  if (update.error) throw new Error(update.error.message);
}

async function verifyPairCompatibility(
  openai: OpenAI,
  model: string,
  promptCandidate: PromptCandidate,
  feedback: PromptFeedbackExample[],
): Promise<
  CompatibilityOutput & { usage: OpenAI.CompletionUsage | undefined }
> {
  const completion = await openai.chat.completions.create({
    model,
    reasoning_effort: SCORING_REASONING,
    temperature: 0,
    messages: buildVerificationMessages(promptCandidate, feedback),
    response_format: {
      type: "json_schema",
      json_schema: COMPATIBILITY_RESPONSE_SCHEMA,
    },
    max_completion_tokens: 300,
  });
  const parsed = JSON.parse(
    completion.choices[0]?.message?.content ?? "{}",
  ) as Partial<CompatibilityOutput>;
  const reason = typeof parsed.reason === "string" ? parsed.reason.trim() : "";
  if (
    typeof parsed.compatible !== "boolean" ||
    reason.length === 0 ||
    reason.length > 160 ||
    /[\r\n]/.test(reason)
  ) {
    throw new Error("Compatibility verifier returned invalid output");
  }
  return { compatible: parsed.compatible, reason, usage: completion.usage };
}

interface CachedScore {
  dream_text_hash: string;
  give_text_hash: string;
  helpfulness_score: number;
  triggering_lens: string;
  one_line_explanation: string;
  verification_status: "not_required" | "passed" | "failed";
  verification_reason: string | null;
}

function cachedScoresByPair(rows: CachedScore[]): Map<string, CachedScore> {
  return new Map(
    rows.map((row) => [`${row.dream_text_hash}:${row.give_text_hash}`, row]),
  );
}

/**
 * Scores already computed for these exact texts under the current prompt
 * and model. A pair whose text has not changed is never sent to the model
 * again, across runs and across events.
 */
async function loadCachedScores(
  supabase: SupabaseClient,
  run: DbMatchingRun,
  candidates: CandidateRow[],
): Promise<Map<string, CachedScore>> {
  if (candidates.length === 0) return new Map();
  const dreamHashes = [...new Set(candidates.map((c) => c.dream_text_hash))];
  const { data, error } = await supabase
    .from("matching_scores")
    .select(
      "dream_text_hash, give_text_hash, helpfulness_score, triggering_lens, one_line_explanation, verification_status, verification_reason",
    )
    .in("dream_text_hash", dreamHashes)
    .eq("scoring_model", run.scoring_model)
    .eq("prompt_version", run.prompt_version)
    .returns<CachedScore[]>();
  if (error) throw new Error(error.message);
  const wanted = new Set(
    candidates.map((c) => `${c.dream_text_hash}:${c.give_text_hash}`),
  );
  return new Map(
    (data ?? [])
      .filter((row) =>
        wanted.has(`${row.dream_text_hash}:${row.give_text_hash}`),
      )
      .map((row) => [`${row.dream_text_hash}:${row.give_text_hash}`, row]),
  );
}

/**
 * The sources of just these pairs, read again and laid over the context the
 * step loaded. It catches text edited while the model was scoring without
 * reloading every Dream, Give and profile of the event after each batch of
 * five, which grows with the event and would hit the API's row limit.
 */
export async function refreshPairSources(
  supabase: SupabaseClient,
  context: LoadedContext,
  pairs: Array<
    Pick<
      ScoringCandidate,
      "dreamId" | "giveId" | "dreamAttendeeId" | "giveAttendeeId"
    >
  >,
): Promise<LoadedContext> {
  const unique = (values: string[]) => [...new Set(values)];
  const [dreams, gives, profiles] = await Promise.all([
    supabase
      .from("dreams")
      .select("id, attendee_id, description, category, tags")
      .in("id", unique(pairs.map((p) => p.dreamId)))
      .returns<DreamRow[]>(),
    supabase
      .from("gives")
      .select("id, attendee_id, description, category, tags")
      .in("id", unique(pairs.map((p) => p.giveId)))
      .returns<GiveRow[]>(),
    supabase
      .from("attendee_profiles")
      .select("attendee_id, occupation, one_liner")
      .eq("event_id", context.event.id)
      .in(
        "attendee_id",
        unique(pairs.flatMap((p) => [p.dreamAttendeeId, p.giveAttendeeId])),
      )
      .returns<Omit<ProfileContext, "location">[]>(),
  ]);
  if (dreams.error) throw new Error(dreams.error.message);
  if (gives.error) throw new Error(gives.error.message);
  if (profiles.error) throw new Error(profiles.error.message);

  const merged = new Map(context.profiles);
  for (const profile of profiles.data ?? []) {
    merged.set(profile.attendee_id, {
      ...profile,
      location: context.profiles.get(profile.attendee_id)?.location ?? null,
    });
  }
  return {
    event: context.event,
    dreams: dreams.data ?? [],
    gives: gives.data ?? [],
    profiles: merged,
  };
}

/**
 * Set when the database has no batch functions (their migration is not applied
 * yet, or its schema is not loaded yet). Calls then use the older queries until
 * this time, and the batch functions are tried again after it.
 */
let batchFunctionsRetryAt = 0;
const BATCH_FUNCTIONS_RETRY_MS = 60_000;

function batchFunctionsAvailable(): boolean {
  return Date.now() >= batchFunctionsRetryAt;
}

function isMissingFunction(error: { code?: string; message?: string }) {
  return (
    error.code === "PGRST202" ||
    /could not find the function/i.test(error.message ?? "")
  );
}

/**
 * Claims a batch and, in the same request, reads the cached scores of its
 * pairs. Falls back to the two separate requests when the database does not
 * have claim_matching_batch yet.
 */
export async function claimBatch(
  supabase: SupabaseClient,
  run: DbMatchingRun,
): Promise<{ candidates: CandidateRow[]; cached: CachedScore[] | null }> {
  if (batchFunctionsAvailable()) {
    const result = await supabase.rpc("claim_matching_batch", {
      p_run_id: run.id,
      p_limit: AI_MATCH_CALIBRATION.scoringBatchSize,
    });
    if (!result.error) {
      const data = (result.data ?? {}) as {
        candidates?: CandidateRow[];
        scores?: CachedScore[];
      };
      return { candidates: data.candidates ?? [], cached: data.scores ?? [] };
    }
    if (!isMissingFunction(result.error)) {
      throw new Error(result.error.message);
    }
    batchFunctionsRetryAt = Date.now() + BATCH_FUNCTIONS_RETRY_MS;
  }
  const claim = await supabase.rpc("claim_matching_candidates", {
    p_run_id: run.id,
    p_limit: AI_MATCH_CALIBRATION.scoringBatchSize,
  });
  if (claim.error) throw new Error(claim.error.message);
  return { candidates: (claim.data ?? []) as CandidateRow[], cached: null };
}

/**
 * refreshPairSources in one request through get_pair_sources, or the three
 * queries it replaces when the database does not have that function yet.
 */
export async function refreshSourcesBatched(
  supabase: SupabaseClient,
  context: LoadedContext,
  pairs: Array<
    Pick<
      ScoringCandidate,
      "dreamId" | "giveId" | "dreamAttendeeId" | "giveAttendeeId"
    >
  >,
): Promise<LoadedContext> {
  if (batchFunctionsAvailable()) {
    const unique = (values: string[]) => [...new Set(values)];
    const result = await supabase.rpc("get_pair_sources", {
      p_event_id: context.event.id,
      p_dream_ids: unique(pairs.map((p) => p.dreamId)),
      p_give_ids: unique(pairs.map((p) => p.giveId)),
      p_attendee_ids: unique(
        pairs.flatMap((p) => [p.dreamAttendeeId, p.giveAttendeeId]),
      ),
    });
    if (!result.error) {
      const data = (result.data ?? {}) as {
        dreams?: DreamRow[];
        gives?: GiveRow[];
        profiles?: Array<Omit<ProfileContext, "location">>;
      };
      const merged = new Map(context.profiles);
      for (const profile of data.profiles ?? []) {
        merged.set(profile.attendee_id, {
          ...profile,
          location: context.profiles.get(profile.attendee_id)?.location ?? null,
        });
      }
      return {
        event: context.event,
        dreams: data.dreams ?? [],
        gives: data.gives ?? [],
        profiles: merged,
      };
    }
    if (!isMissingFunction(result.error)) {
      throw new Error(result.error.message);
    }
    batchFunctionsRetryAt = Date.now() + BATCH_FUNCTIONS_RETRY_MS;
  }
  return refreshPairSources(supabase, context, pairs);
}

type FeedbackResult = { examples: PromptFeedbackExample[] } | { error: string };

/** The organizer's recent accepts and skips, shaped for the scoring prompt. */
async function readPromptFeedback(
  supabase: SupabaseClient,
  eventId: string,
): Promise<FeedbackResult> {
  try {
    const result = await supabase
      .from("matching_feedback_logs")
      .select("*")
      .eq("event_id", eventId)
      .order("created_at", { ascending: false })
      .limit(100)
      .returns<DbMatchingFeedbackLog[]>();
    if (result.error) return { error: result.error.message };
    const selected = selectFeedbackExamples(
      (result.data ?? []).map((row) => ({
        id: row.id,
        eventId: row.event_id,
        action: row.action,
        timestamp: row.created_at,
        dreamText: row.dream_text ?? undefined,
        giveText: row.give_text ?? undefined,
        aiScore: row.ai_score,
        triggeringLens: (row.triggering_lens as TriggeringLens | null) ?? null,
      })),
      eventId,
    );
    return {
      examples: selected.map((example) => ({
        action: example.action,
        dreamText: example.dreamText ?? "",
        giveText: example.giveText ?? "",
        aiScore: example.aiScore ?? null,
        triggeringLens: example.triggeringLens ?? null,
      })),
    };
  } catch (error) {
    return { error: error instanceof Error ? error.message : String(error) };
  }
}

/**
 * Feedback changes only when an organizer acts, so workers share one read and
 * it is read again after FEEDBACK_REFRESH_MS. A failed read is never kept.
 */
function feedbackLoader(
  supabase: SupabaseClient,
  eventId: string,
): () => Promise<FeedbackResult> {
  let cached: { at: number; result: Promise<FeedbackResult> } | null = null;
  return () => {
    if (cached && Date.now() - cached.at < FEEDBACK_REFRESH_MS) {
      return cached.result;
    }
    const result = readPromptFeedback(supabase, eventId);
    const entry = { at: Date.now(), result };
    cached = entry;
    void result.then((value) => {
      if ("error" in value && cached === entry) cached = null;
    });
    return result;
  };
}

async function advanceScoring(
  supabase: SupabaseClient,
  openai: OpenAI,
  run: DbMatchingRun,
  preloaded?: LoadedContext,
  budgetCents?: number,
  loadFeedback: () => Promise<FeedbackResult> = () =>
    readPromptFeedback(supabase, run.event_id),
): Promise<number> {
  const { candidates, cached: claimedScores } = await claimBatch(supabase, run);
  const context = preloaded ?? (await loadContext(supabase, run.event_id));

  if (candidates.length === 0) return 0;

  const dreamMap = new Map(context.dreams.map((dream) => [dream.id, dream]));
  const giveMap = new Map(context.gives.map((give) => [give.id, give]));
  const promptCandidates: PromptCandidate[] = [];
  const scoringCandidates = new Map<string, ScoringCandidate>();
  const staleIds: string[] = [];

  for (const candidate of candidates) {
    const dream = dreamMap.get(candidate.dream_id);
    const give = giveMap.get(candidate.give_id);
    if (!dream?.attendee_id || !give?.attendee_id) {
      staleIds.push(candidate.id);
      continue;
    }
    const currentDreamHash = hashMatchingText(
      sourceText(context, "dream", dream),
    );
    const currentGiveHash = hashMatchingText(sourceText(context, "give", give));
    if (
      currentDreamHash !== candidate.dream_text_hash ||
      currentGiveHash !== candidate.give_text_hash
    ) {
      staleIds.push(candidate.id);
      continue;
    }
    const candidateId = `candidate_${promptCandidates.length + 1}`;
    promptCandidates.push({
      candidateId,
      dreamText: dream.description,
      giveText: give.description,
      dreamContext: promptContext(context, dream.attendee_id),
      giveContext: promptContext(context, give.attendee_id),
    });
    scoringCandidates.set(candidateId, {
      dreamId: dream.id,
      giveId: give.id,
      dreamAttendeeId: dream.attendee_id,
      giveAttendeeId: give.attendee_id,
      dreamTextHash: candidate.dream_text_hash,
      giveTextHash: candidate.give_text_hash,
    });
  }

  if (staleIds.length > 0) {
    const staleUpdate = await supabase
      .from("matching_run_candidates")
      .update({ state: "skipped", error_message: "Source text changed" })
      .in("id", staleIds);
    if (staleUpdate.error) throw new Error(staleUpdate.error.message);
  }

  // ── Score cache ──────────────────────────────────────────────────────────
  // Pairs scored before under this prompt and model skip the model entirely.
  // The feedback read does not depend on the cache lookup, so both go at once.
  const [cached, feedbackResult] = await Promise.all([
    claimedScores
      ? cachedScoresByPair(claimedScores)
      : loadCachedScores(supabase, run, candidates),
    loadFeedback(),
  ]);
  const candidateRowByPair = new Map(
    candidates.map((c) => [`${c.dream_id}:${c.give_id}`, c]),
  );
  const cachedRows: Array<Record<string, unknown>> = [];
  const cachedCandidateIds: string[] = [];
  for (const [candidateId, sc] of [...scoringCandidates.entries()]) {
    const hit = cached.get(`${sc.dreamTextHash}:${sc.giveTextHash}`);
    if (!hit) continue;
    scoringCandidates.delete(candidateId);
    const row = candidateRowByPair.get(`${sc.dreamId}:${sc.giveId}`);
    if (row) cachedCandidateIds.push(row.id);
    if (hit.helpfulness_score >= AI_MATCH_CALIBRATION.storageFloor) {
      cachedRows.push({
        event_id: run.event_id,
        attendee_a_id: sc.giveAttendeeId,
        attendee_b_id: sc.dreamAttendeeId,
        status: "pending_review",
        reasoning: hit.one_line_explanation,
        confidence: hit.helpfulness_score,
        give_description: giveMap.get(sc.giveId)?.description,
        dream_description: dreamMap.get(sc.dreamId)?.description,
        dream_id: sc.dreamId,
        give_id: sc.giveId,
        helpfulness_score: hit.helpfulness_score,
        triggering_lens: hit.triggering_lens,
        one_line_explanation: hit.one_line_explanation,
        pair_state: "pending",
        verification_status: hit.verification_status,
        verification_reason: hit.verification_reason,
      });
    }
  }
  for (let i = promptCandidates.length - 1; i >= 0; i--) {
    const candidateId = promptCandidates[i]?.candidateId;
    if (candidateId && !scoringCandidates.has(candidateId)) {
      promptCandidates.splice(i, 1);
    }
  }
  if (cachedRows.length > 0) {
    const insert = await supabase.from("match_suggestions").upsert(cachedRows, {
      onConflict: "event_id,dream_id,give_id",
      ignoreDuplicates: true,
    });
    if (insert.error) throw new Error(insert.error.message);
  }
  if (cachedCandidateIds.length > 0) {
    const done = await supabase
      .from("matching_run_candidates")
      .update({ state: "completed", error_message: null })
      .in("id", cachedCandidateIds);
    if (done.error) throw new Error(done.error.message);
  }

  if (promptCandidates.length === 0) return candidates.length;

  if ("error" in feedbackResult) throw new Error(feedbackResult.error);
  const promptFeedback = feedbackResult.examples;

  try {
    if (!isSingleDreamBatch(scoringCandidates)) {
      throw new Error(
        "Claimed candidates must share one Dream; apply the single-Dream claim migration",
      );
    }
    await assertBudget(supabase, {
      eventId: run.event_id,
      runId: run.id,
      budgetCents,
    });
    const completion = await openai.chat.completions.create({
      model: run.scoring_model,
      reasoning_effort: SCORING_REASONING,
      temperature: 0.1,
      messages: buildScoringMessages(promptCandidates, promptFeedback),
      response_format: {
        type: "json_schema",
        json_schema: SCORING_RESPONSE_SCHEMA,
      },
      max_completion_tokens: 3500,
    });
    // Recording the spend and re-reading the pair texts are independent.
    const [, latestContext] = await Promise.all([
      recordUsage(supabase, {
        eventId: run.event_id,
        runId: run.id,
        purpose: "scoring",
        model: run.scoring_model,
        usage: completion.usage,
      }),
      refreshSourcesBatched(supabase, context, [...scoringCandidates.values()]),
    ]);
    const parsed = JSON.parse(
      completion.choices[0]?.message?.content ?? '{"pairs":[]}',
    ) as { pairs?: ScoredCandidateOutput[] };
    const latestDreams = new Map(
      latestContext.dreams.map((dream) => [dream.id, dream]),
    );
    const latestGives = new Map(
      latestContext.gives.map((give) => [give.id, give]),
    );
    const freshCandidates = new Map(
      [...scoringCandidates.entries()].filter(([, candidate]) => {
        const dream = latestDreams.get(candidate.dreamId);
        const give = latestGives.get(candidate.giveId);
        if (!dream || !give) return false;
        return (
          hashMatchingText(sourceText(latestContext, "dream", dream)) ===
            candidate.dreamTextHash &&
          hashMatchingText(sourceText(latestContext, "give", give)) ===
            candidate.giveTextHash
        );
      }),
    );
    const provisional = validateScoredPairs(
      parsed.pairs ?? [],
      freshCandidates,
    );
    const promptCandidatesById = new Map(
      promptCandidates.map((candidate) => [candidate.candidateId, candidate]),
    );
    const promptCandidatesByPair = new Map(
      [...scoringCandidates.entries()].map(([candidateId, candidate]) => [
        `${candidate.dreamId}:${candidate.giveId}`,
        promptCandidatesById.get(candidateId),
      ]),
    );
    const provisionalForVerification = provisional.filter(
      (pair) => pair.helpfulness_score >= AI_MATCH_CALIBRATION.storageFloor,
    );
    // Every verification call is paid for whether or not it passes. Each one is
    // counted as it finishes and the whole batch is recorded once afterwards.
    const verificationUsage: Array<OpenAI.CompletionUsage | undefined> = [];
    const verificationOutcomes = await Promise.allSettled(
      provisionalForVerification.map(async (pair) => {
        const promptCandidate = promptCandidatesByPair.get(
          `${pair.dream_id}:${pair.give_id}`,
        );
        if (!promptCandidate) return null;
        try {
          const verification = await verifyPairCompatibility(
            openai,
            run.scoring_model,
            promptCandidate,
            promptFeedback,
          );
          verificationUsage.push(verification.usage);
          return {
            pair,
            status: verification.compatible
              ? ("passed" as const)
              : ("failed" as const),
            reason: verification.reason,
          };
        } catch (error) {
          // A check that merely failed leaves the pair for another try. The
          // kill switch and a refused call must reach the batch handler instead.
          if (error instanceof OpenAIDisabledError || apiRefusal(error)) {
            throw error;
          }
          return null;
        }
      }),
    );
    if (verificationUsage.length > 0) {
      await recordUsage(supabase, {
        eventId: run.event_id,
        runId: run.id,
        purpose: "verification",
        model: run.scoring_model,
        usage: sumUsage(verificationUsage),
      });
    }
    const verificationFailure = verificationOutcomes.find(
      (outcome): outcome is PromiseRejectedResult =>
        outcome.status === "rejected",
    );
    if (verificationFailure) throw verificationFailure.reason;
    const verificationResults = verificationOutcomes.flatMap((outcome) =>
      outcome.status === "fulfilled" ? [outcome.value] : [],
    );
    const verified = verificationResults.filter(
      (
        result,
      ): result is {
        pair: ScoredPairOutput;
        status: "passed" | "failed";
        reason: string;
      } => result !== null,
    );
    const valid = [
      ...provisional.filter(
        (pair) => pair.helpfulness_score < AI_MATCH_CALIBRATION.storageFloor,
      ),
      ...verified.map((result) => result.pair),
    ];
    const validByKey = new Map(
      valid.map((pair) => [`${pair.dream_id}:${pair.give_id}`, pair]),
    );
    const candidatesByPair = new Map(
      [...scoringCandidates.values()].map((candidate) => [
        `${candidate.dreamId}:${candidate.giveId}`,
        candidate,
      ]),
    );
    const verificationByKey = new Map(
      verified.map((result) => [
        `${result.pair.dream_id}:${result.pair.give_id}`,
        result,
      ]),
    );
    const stored = verified.map((result) => result.pair);
    const writeSuggestions = async () => {
      if (stored.length === 0) return;
      const insert = await supabase.from("match_suggestions").upsert(
        stored.map((pair) => {
          const candidate = candidatesByPair.get(
            `${pair.dream_id}:${pair.give_id}`,
          );
          const dream = dreamMap.get(pair.dream_id);
          const give = giveMap.get(pair.give_id);
          const verification = verificationByKey.get(
            `${pair.dream_id}:${pair.give_id}`,
          );
          return {
            event_id: run.event_id,
            attendee_a_id: candidate?.giveAttendeeId,
            attendee_b_id: candidate?.dreamAttendeeId,
            status: "pending_review",
            reasoning: pair.one_line_explanation,
            confidence: pair.helpfulness_score,
            give_description: give?.description,
            dream_description: dream?.description,
            dream_id: pair.dream_id,
            give_id: pair.give_id,
            helpfulness_score: pair.helpfulness_score,
            triggering_lens: pair.triggering_lens,
            one_line_explanation: pair.one_line_explanation,
            pair_state: "pending",
            verification_status: verification?.status ?? "failed",
            verification_reason:
              verification?.reason ?? "Compatibility verification unavailable",
          };
        }),
        { onConflict: "event_id,dream_id,give_id", ignoreDuplicates: true },
      );
      if (insert.error) throw new Error(insert.error.message);
    };

    // Persist every score we paid for, so no pair is scored twice.
    const cacheRows = valid.map((pair) => {
      const candidate = candidatesByPair.get(
        `${pair.dream_id}:${pair.give_id}`,
      );
      const verification = verificationByKey.get(
        `${pair.dream_id}:${pair.give_id}`,
      );
      return {
        dream_text_hash: candidate?.dreamTextHash ?? "",
        give_text_hash: candidate?.giveTextHash ?? "",
        helpfulness_score: pair.helpfulness_score,
        triggering_lens: pair.triggering_lens,
        one_line_explanation: pair.one_line_explanation,
        verification_status: verification?.status ?? "not_required",
        verification_reason: verification?.reason ?? null,
        scoring_model: run.scoring_model,
        prompt_version: run.prompt_version,
      };
    });
    const writeScoreCache = async () => {
      if (cacheRows.length === 0) return;
      const cacheInsert = await supabase
        .from("matching_scores")
        .upsert(cacheRows, { onConflict: "dream_text_hash,give_text_hash" });
      if (cacheInsert.error) {
        console.error(
          "matching_scores upsert failed:",
          cacheInsert.error.message,
        );
      }
    };
    // The two writes do not depend on each other.
    await Promise.all([writeSuggestions(), writeScoreCache()]);

    const freshKeys = new Set(
      [...freshCandidates.values()].map((c) => `${c.dreamId}:${c.giveId}`),
    );
    const returnedIds = new Set(
      (parsed.pairs ?? []).map((p) => p.candidate_id),
    );
    const checkedKeys = new Set(
      provisional.map((pair) => `${pair.dream_id}:${pair.give_id}`),
    );
    const reasonByKey = new Map<string, string>();
    for (const [candidateId, c] of scoringCandidates) {
      const key = `${c.dreamId}:${c.giveId}`;
      if (validByKey.has(key)) continue;
      reasonByKey.set(
        key,
        dropReason({
          fresh: freshKeys.has(key),
          returned: returnedIds.has(candidateId),
          passedChecks: checkedKeys.has(key),
        }),
      );
    }
    if (reasonByKey.size > 0) {
      const counts: Record<string, number> = {};
      for (const reason of reasonByKey.values())
        counts[reason] = (counts[reason] ?? 0) + 1;
      console.warn(
        JSON.stringify({
          log: "matching_pairs_dropped",
          runId: run.id,
          asked: scoringCandidates.size,
          counts,
        }),
      );
    }

    const staleIdSet = new Set(staleIds);
    const terminalUpdates = candidates
      .filter((candidate) => !staleIdSet.has(candidate.id))
      .map((candidate) => {
        const key = `${candidate.dream_id}:${candidate.give_id}`;
        const scored = validByKey.has(key);
        return {
          id: candidate.id,
          state: scored
            ? "completed"
            : candidate.attempts >= 3
              ? "failed"
              : "queued",
          error_message: scored
            ? null
            : (reasonByKey.get(key) ?? DROP_REASON.omitted),
        };
      });
    await Promise.all(
      groupCandidateUpdates(terminalUpdates).map(async (group) => {
        const update = await supabase
          .from("matching_run_candidates")
          .update(group.patch)
          .in("id", group.ids);
        if (update.error) throw new Error(update.error.message);
      }),
    );
  } catch (error) {
    const message = sanitizeError(error);
    const overBudget = error instanceof BudgetExceededError;
    // A refused key, a rate limit or the kill switch says nothing about these
    // pairs, so they keep their attempts and go back in the queue for any
    // worker to take.
    const refusal = apiRefusal(error);
    const switchedOff = error instanceof OpenAIDisabledError;
    const spared = overBudget || switchedOff || refusal !== null;
    await Promise.all(
      groupCandidateUpdates(
        candidates.map((candidate) => ({
          id: candidate.id,
          state: !spared && candidate.attempts >= 3 ? "failed" : "queued",
          error_message: message,
          ...(spared ? { attempts: Math.max(0, candidate.attempts - 1) } : {}),
        })),
      ).map(async (group) => {
        const update = await supabase
          .from("matching_run_candidates")
          .update(group.patch)
          .in("id", group.ids);
        if (update.error) throw new Error(update.error.message);
      }),
    );
    // Stop here for anything waiting cannot fix: the budget, the kill switch, a
    // refused key, or an account out of credit.
    if (overBudget || switchedOff || refusal?.fatal) throw error;
    // A real rate limit: wait as long as OpenAI asked before taking more.
    if (refusal) {
      await new Promise((resolve) => setTimeout(resolve, refusal.retryAfterMs));
    }
  }

  return candidates.length;
}

/** Time left for batches already under way when a step stops taking new ones. */
const SCORING_SETTLE_MS = 15_000;
/** Empty claims in a row, half a second apart, before a worker gives up on queued pairs. */
const SCORING_IDLE_RETRIES = 20;
/** Workers share one feedback read for this long. */
const FEEDBACK_REFRESH_MS = 30_000;
/** How often the organizer's progress count is refreshed during scoring. */
const PROGRESS_INTERVAL_MS = 5_000;

/** Scoring workers running at once. Each takes the next batch as soon as it is free. */
const SCORING_CONCURRENCY = MATCHING_CONCURRENCY;

interface AdvanceOptions {
  /**
   * Wall-clock budget. The worker keeps taking steps until this many
   * milliseconds have passed or the run reaches a terminal state. Default is
   * one step, which is what the admin "advance" button expects.
   */
  timeBudgetMs?: number;
}

async function loadRun(
  supabase: SupabaseClient,
  runId: string,
): Promise<DbMatchingRun> {
  const result = await supabase
    .from("matching_runs")
    .select("*")
    .eq("id", runId)
    .single<DbMatchingRun>();
  if (result.error || !result.data) {
    throw new Error(result.error?.message ?? "Matching run not found");
  }
  return result.data;
}

/**
 * One step of the state machine. Scoring runs several claimed batches at
 * once; each claim is its own `FOR UPDATE SKIP LOCKED` transaction so
 * parallel workers never see the same candidate.
 */
async function step(
  supabase: SupabaseClient,
  openai: OpenAI,
  run: DbMatchingRun,
  deadline: number,
): Promise<void> {
  if (run.status === "queued") {
    const update = await supabase
      .from("matching_runs")
      .update({
        status: "embedding",
        started_at: run.started_at ?? new Date().toISOString(),
        error_message: null,
      })
      .eq("id", run.id);
    if (update.error) throw new Error(update.error.message);
  } else if (run.status === "embedding") {
    await advanceEmbeddings(supabase, openai, run);
  } else if (run.status === "retrieving") {
    await advanceRetrieval(supabase, run);
  } else if (run.status === "scoring") {
    const [context, budgetCents] = await Promise.all([
      loadContext(supabase, run.event_id),
      loadBudgetCents(supabase, run.event_id),
    ]);
    // Every worker takes its next batch the moment it is free, so one slow
    // batch never holds the others back. Each worker does at least one batch,
    // then keeps going until the pairs run out or the time budget is nearly
    // spent, leaving room for batches already under way to finish.
    const loadFeedback = feedbackLoader(supabase, run.event_id);
    const stopClaimingAt = deadline - SCORING_SETTLE_MS;
    let failed = false;
    let failure: unknown;
    const worker = async (): Promise<void> => {
      let idle = 0;
      try {
        do {
          const claimed = await advanceScoring(
            supabase,
            openai,
            run,
            context,
            budgetCents,
            loadFeedback,
          );
          if (claimed > 0) {
            idle = 0;
            continue;
          }
          // A claim skips pairs other workers are claiming at that moment, so
          // an empty claim does not mean the pairs have run out. Stop only
          // when none are queued, or when nothing has come free for a while.
          if (
            (await countCandidates(supabase, run.id, ["queued"])) === 0 ||
            ++idle >= SCORING_IDLE_RETRIES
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
    let progress: Promise<void> = Promise.resolve();
    const timer = setInterval(() => {
      progress = reportScoringProgress(supabase, run.id).catch(() => undefined);
    }, PROGRESS_INTERVAL_MS);
    try {
      await Promise.all(
        Array.from({ length: Math.max(1, SCORING_CONCURRENCY) }, worker),
      );
    } finally {
      clearInterval(timer);
      // A write still in flight must land before the final count does.
      await progress;
    }
    if (failed) throw failure;
    await updateRunProgress(
      supabase,
      run,
      context.event.ai_match_surfacing_threshold,
    );
  } else if (run.status === "explaining") {
    await advanceExplanations(supabase, openai, run, deadline);
  }
}

/** True when the run's event is closed and the run was stopped. */
async function stopRunIfEventClosed(
  supabase: SupabaseClient,
  run: DbMatchingRun,
): Promise<boolean> {
  const { data: event } = await supabase
    .from("events")
    .select("status")
    .eq("id", run.event_id)
    .maybeSingle<{ status: string }>();
  if (event?.status !== "archived") return false;
  const update = await supabase
    .from("matching_runs")
    .update({
      status: "failed",
      error_message: eventClosed.runStopped,
      completed_at: new Date().toISOString(),
    })
    .eq("id", run.id);
  if (update.error) throw new Error(update.error.message);
  return true;
}

export async function advanceMatchingRun(
  supabase: SupabaseClient,
  runId: string,
  openai: OpenAI = getOpenAI(),
  options: AdvanceOptions = {},
): Promise<MatchingRun> {
  const deadline = Date.now() + (options.timeBudgetMs ?? 0);
  let run = await loadRun(supabase, runId);

  while (!["completed", "failed"].includes(run.status)) {
    // Closing an event turns matching off (FR-EVT-6). A run that was already
    // going stops here and is recorded as failed, so it never counts toward
    // the two completed runs in a week (FR-MAT-2).
    if (await stopRunIfEventClosed(supabase, run)) break;
    try {
      await step(supabase, openai, run, deadline);
    } catch (error) {
      const message = sanitizeError(error);
      // Switching OpenAI off is the operator's choice, not a failure: the run
      // is left where it is, with the reason, and carries on once it is on.
      if (error instanceof OpenAIDisabledError) {
        await supabase
          .from("matching_runs")
          .update({ error_message: message })
          .eq("id", run.id);
        break;
      }
      const overBudget = error instanceof BudgetExceededError;
      const retryCount = run.retry_count + 1;
      const giveUp =
        overBudget || retryCount >= AI_MATCH_CALIBRATION.maxRetries;
      const update = await supabase
        .from("matching_runs")
        .update({
          retry_count: Math.min(retryCount, AI_MATCH_CALIBRATION.maxRetries),
          status: giveUp ? "failed" : run.status,
          error_message: message,
          completed_at: giveUp ? new Date().toISOString() : null,
        })
        .eq("id", run.id);
      if (update.error) throw new Error(update.error.message);
      // A failed step ends this invocation; the cron retries on its next tick.
      break;
    }
    run = await loadRun(supabase, runId);
    if (Date.now() >= deadline) break;
  }

  return toMatchingRun(await loadRun(supabase, runId));
}

export async function cleanupMatchingRuns(
  supabase: SupabaseClient,
  beforeIso: string,
): Promise<void> {
  const result = await supabase
    .from("matching_runs")
    .delete()
    .in("status", ["completed", "failed"])
    .lt("completed_at", beforeIso);
  if (result.error) throw new Error(result.error.message);
}

export function isTriggeringLens(value: string): value is TriggeringLens {
  return [
    "semantic_expansion",
    "direct_intent",
    "indirect_intent",
    "outcome_acceleration",
    "context",
  ].includes(value);
}
