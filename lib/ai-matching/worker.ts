import type { SupabaseClient } from "@supabase/supabase-js";
import type OpenAI from "openai";

import { getOpenAI } from "@/lib/clients/openai";

import type {
  DbMatchingFeedbackLog,
  DbMatchingRun,
  TriggeringLens,
} from "@/types/database";
import { type MatchingRun, toMatchingRun } from "@/types/entities";

import {
  AI_MATCH_CALIBRATION,
  buildMatchingText,
  cosineSimilarity,
  hashMatchingText,
  isSingleDreamBatch,
  parseEmbedding,
  rankCandidates,
  type ScoredCandidateOutput,
  type ScoredPairOutput,
  type ScoringCandidate,
  selectFeedbackExamples,
  validateScoredPairs,
} from "./core";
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

interface MatchingEmbeddingRow {
  event_id: string;
  source_kind: "dream" | "give";
  dream_id: string | null;
  give_id: string | null;
  attendee_id: string;
  text_hash: string;
  embedding: string | number[];
}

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

interface LoadedContext {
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

async function loadContext(
  supabase: SupabaseClient,
  eventId: string,
): Promise<LoadedContext> {
  const [eventResult, dreamsResult, givesResult, profilesResult] =
    await Promise.all([
      supabase
        .from("events")
        .select(
          "id, category, location, ai_match_surfacing_threshold, demographics_in_matching",
        )
        .eq("id", eventId)
        .single<EventContext>(),
      supabase
        .from("dreams")
        .select("id, attendee_id, description, category, tags")
        .eq("event_id", eventId)
        .not("attendee_id", "is", null)
        .returns<DreamRow[]>(),
      supabase
        .from("gives")
        .select("id, attendee_id, description, category, tags")
        .eq("event_id", eventId)
        .not("attendee_id", "is", null)
        .returns<GiveRow[]>(),
      supabase
        .from("attendee_profiles")
        .select("attendee_id, occupation, one_liner")
        .eq("event_id", eventId)
        .returns<Omit<ProfileContext, "location">[]>(),
    ]);

  if (eventResult.error || !eventResult.data) {
    throw new Error(eventResult.error?.message ?? "Event not found");
  }
  if (dreamsResult.error) throw new Error(dreamsResult.error.message);
  if (givesResult.error) throw new Error(givesResult.error.message);
  if (profilesResult.error) throw new Error(profilesResult.error.message);

  // Demographics feed the matcher only when the event has opted in. Off by
  // default and not exposed in the UI; see 20260918000006.
  const locations = new Map<string, string | null>();
  if (eventResult.data.demographics_in_matching) {
    const demo = await supabase
      .from("attendee_demographics")
      .select("attendee_id, location")
      .eq("event_id", eventId);
    for (const row of demo.data ?? [])
      locations.set(row.attendee_id, row.location);
  }

  return {
    event: eventResult.data,
    dreams: dreamsResult.data ?? [],
    gives: givesResult.data ?? [],
    profiles: new Map(
      (profilesResult.data ?? []).map((profile) => [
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
  const existingResult = await supabase
    .from("matching_embeddings")
    .select("source_kind, dream_id, give_id, text_hash")
    .eq("event_id", run.event_id)
    .returns<
      Array<{
        source_kind: "dream" | "give";
        dream_id: string | null;
        give_id: string | null;
        text_hash: string;
      }>
    >();
  if (existingResult.error) throw new Error(existingResult.error.message);

  const existingHashes = new Map(
    (existingResult.data ?? []).map((row) => [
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

  const batch = stale.slice(0, EMBEDDING_BATCH_SIZE);
  const response = await openai.embeddings.create({
    model: AI_MATCH_CALIBRATION.embeddingModel,
    input: batch.map((source) => source.text),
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
  const context = await loadContext(supabase, run.event_id);
  const [
    embeddingsResult,
    pairStatesResult,
    legacyResult,
    existingMatchesResult,
  ] = await Promise.all([
    supabase
      .from("matching_embeddings")
      .select(
        "event_id, source_kind, dream_id, give_id, attendee_id, text_hash, embedding",
      )
      .eq("event_id", run.event_id)
      .returns<MatchingEmbeddingRow[]>(),
    supabase
      .from("match_suggestions")
      .select("dream_id, give_id")
      .eq("event_id", run.event_id)
      .not("dream_id", "is", null)
      .not("give_id", "is", null)
      .returns<Array<{ dream_id: string; give_id: string }>>(),
    supabase
      .from("match_suggestions")
      .select("attendee_a_id, attendee_b_id")
      .eq("event_id", run.event_id)
      .in("pair_state", ["accepted", "denied"])
      .or("dream_id.is.null,give_id.is.null")
      .returns<
        Array<{ attendee_a_id: string | null; attendee_b_id: string | null }>
      >(),
    supabase
      .from("matches")
      .select("dream_id, give_id, attendee_a_id, attendee_b_id")
      .eq("event_id", run.event_id)
      .neq("status", "deleted")
      .returns<
        Array<{
          dream_id: string | null;
          give_id: string | null;
          attendee_a_id: string | null;
          attendee_b_id: string | null;
        }>
      >(),
  ]);
  if (embeddingsResult.error) throw new Error(embeddingsResult.error.message);
  if (pairStatesResult.error) throw new Error(pairStatesResult.error.message);
  if (legacyResult.error) throw new Error(legacyResult.error.message);
  if (existingMatchesResult.error)
    throw new Error(existingMatchesResult.error.message);

  const embeddings = embeddingsResult.data ?? [];
  const dreamEmbeddings = new Map(
    embeddings
      .filter((row) => row.source_kind === "dream" && row.dream_id)
      .map((row) => [row.dream_id as string, row]),
  );
  const giveEmbeddings = new Map(
    embeddings
      .filter((row) => row.source_kind === "give" && row.give_id)
      .map((row) => [row.give_id as string, row]),
  );
  const exactExclusions = new Set(
    (pairStatesResult.data ?? []).map(
      (row) => `${row.dream_id}:${row.give_id}`,
    ),
  );
  for (const row of existingMatchesResult.data ?? []) {
    if (row.dream_id && row.give_id) {
      exactExclusions.add(`${row.dream_id}:${row.give_id}`);
    }
  }
  const legacyAttendeeExclusions = new Set<string>();
  for (const row of legacyResult.data ?? []) {
    if (!row.attendee_a_id || !row.attendee_b_id) continue;
    legacyAttendeeExclusions.add(`${row.attendee_a_id}:${row.attendee_b_id}`);
    legacyAttendeeExclusions.add(`${row.attendee_b_id}:${row.attendee_a_id}`);
  }
  for (const row of existingMatchesResult.data ?? []) {
    if (row.dream_id && row.give_id) continue;
    if (!row.attendee_a_id || !row.attendee_b_id) continue;
    legacyAttendeeExclusions.add(`${row.attendee_a_id}:${row.attendee_b_id}`);
    legacyAttendeeExclusions.add(`${row.attendee_b_id}:${row.attendee_a_id}`);
  }

  const candidateRows: Array<Record<string, unknown>> = [];
  for (const dream of context.dreams) {
    if (!dream.attendee_id) continue;
    const dreamAttendeeId = dream.attendee_id;
    const dreamEmbedding = dreamEmbeddings.get(dream.id);
    if (!dreamEmbedding) continue;
    const ranked = rankCandidates(
      context.gives.flatMap((give) => {
        if (!give.attendee_id) return [];
        if (exactExclusions.has(`${dream.id}:${give.id}`)) return [];
        if (
          legacyAttendeeExclusions.has(`${dreamAttendeeId}:${give.attendee_id}`)
        )
          return [];
        const giveEmbedding = giveEmbeddings.get(give.id);
        if (!giveEmbedding) return [];
        return [
          {
            giveId: give.id,
            dreamAttendeeId,
            giveAttendeeId: give.attendee_id,
            cosineSimilarity: cosineSimilarity(
              parseEmbedding(dreamEmbedding.embedding),
              parseEmbedding(giveEmbedding.embedding),
            ),
            dreamTags: dream.tags ?? [],
            giveTags: give.tags ?? [],
            dreamCategory: dream.category,
            giveCategory: give.category,
          },
        ];
      }),
    );

    for (const candidate of ranked) {
      const giveEmbedding = giveEmbeddings.get(candidate.giveId);
      if (!giveEmbedding) continue;
      candidateRows.push({
        run_id: run.id,
        event_id: run.event_id,
        dream_id: dream.id,
        give_id: candidate.giveId,
        dream_attendee_id: candidate.dreamAttendeeId,
        give_attendee_id: candidate.giveAttendeeId,
        retrieval_score: candidate.retrievalScore,
        dream_text_hash: dreamEmbedding.text_hash,
        give_text_hash: giveEmbedding.text_hash,
      });
    }
  }

  if (candidateRows.length > 0) {
    const insert = await supabase
      .from("matching_run_candidates")
      .upsert(candidateRows, { onConflict: "run_id,dream_id,give_id" });
    if (insert.error) throw new Error(insert.error.message);
  }
  const update = await supabase
    .from("matching_runs")
    .update({
      status: candidateRows.length > 0 ? "scoring" : "completed",
      total_candidates: candidateRows.length,
      completed_at: candidateRows.length > 0 ? null : new Date().toISOString(),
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

async function updateRunProgress(
  supabase: SupabaseClient,
  run: DbMatchingRun,
  threshold: number,
): Promise<void> {
  const [candidateResult, suggestionResult] = await Promise.all([
    supabase
      .from("matching_run_candidates")
      .select("state, dream_id, give_id")
      .eq("run_id", run.id)
      .returns<
        Array<{
          state: CandidateRow["state"];
          dream_id: string;
          give_id: string;
        }>
      >(),
    supabase
      .from("match_suggestions")
      .select("dream_id, give_id, helpfulness_score, verification_status")
      .eq("event_id", run.event_id)
      .eq("pair_state", "pending")
      .not("helpfulness_score", "is", null)
      .returns<
        Array<{
          dream_id: string | null;
          give_id: string | null;
          helpfulness_score: number;
          verification_status: "not_required" | "passed" | "failed";
        }>
      >(),
  ]);
  if (candidateResult.error) throw new Error(candidateResult.error.message);
  if (suggestionResult.error) throw new Error(suggestionResult.error.message);

  const states = candidateResult.data ?? [];
  const terminal = states.filter((row) =>
    ["completed", "failed", "skipped"].includes(row.state),
  ).length;
  const failed = states.some((row) => row.state === "failed");
  const active = states.some((row) =>
    ["queued", "processing"].includes(row.state),
  );
  const runPairs = new Set(
    states.map((row) => `${row.dream_id}:${row.give_id}`),
  );
  const suggestions = (suggestionResult.data ?? []).filter(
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
  const completed = !active;
  const update = await supabase
    .from("matching_runs")
    .update({
      status: completed ? (failed ? "failed" : "completed") : "scoring",
      processed_candidates: terminal,
      persisted_candidates: suggestions.length,
      surfaced_candidates: surfaced,
      completed_at: completed ? new Date().toISOString() : null,
      error_message:
        completed && failed ? "One or more candidate batches failed." : null,
    })
    .eq("id", run.id);
  if (update.error) throw new Error(update.error.message);
}

async function verifyPairCompatibility(
  openai: OpenAI,
  model: string,
  promptCandidate: PromptCandidate,
  feedback: PromptFeedbackExample[],
): Promise<CompatibilityOutput> {
  const completion = await openai.chat.completions.create({
    model,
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
  return { compatible: parsed.compatible, reason };
}

async function advanceScoring(
  supabase: SupabaseClient,
  openai: OpenAI,
  run: DbMatchingRun,
): Promise<void> {
  const claim = await supabase.rpc("claim_matching_candidates", {
    p_run_id: run.id,
    p_limit: AI_MATCH_CALIBRATION.scoringBatchSize,
  });
  if (claim.error) throw new Error(claim.error.message);
  const candidates = (claim.data ?? []) as CandidateRow[];
  const context = await loadContext(supabase, run.event_id);

  if (candidates.length === 0) {
    await updateRunProgress(
      supabase,
      run,
      context.event.ai_match_surfacing_threshold,
    );
    return;
  }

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
  if (promptCandidates.length === 0) {
    await updateRunProgress(
      supabase,
      run,
      context.event.ai_match_surfacing_threshold,
    );
    return;
  }

  const feedbackResult = await supabase
    .from("matching_feedback_logs")
    .select("*")
    .eq("event_id", run.event_id)
    .order("created_at", { ascending: false })
    .limit(100)
    .returns<DbMatchingFeedbackLog[]>();
  if (feedbackResult.error) throw new Error(feedbackResult.error.message);
  const feedback = selectFeedbackExamples(
    (feedbackResult.data ?? []).map((row) => ({
      id: row.id,
      eventId: row.event_id,
      action: row.action,
      timestamp: row.created_at,
      dreamText: row.dream_text ?? undefined,
      giveText: row.give_text ?? undefined,
      aiScore: row.ai_score,
      triggeringLens: (row.triggering_lens as TriggeringLens | null) ?? null,
    })),
    run.event_id,
  );
  const promptFeedback: PromptFeedbackExample[] = feedback.map((example) => ({
    action: example.action,
    dreamText: example.dreamText ?? "",
    giveText: example.giveText ?? "",
    aiScore: example.aiScore ?? null,
    triggeringLens: example.triggeringLens ?? null,
  }));

  try {
    if (!isSingleDreamBatch(scoringCandidates)) {
      throw new Error(
        "Claimed candidates must share one Dream; apply the single-Dream claim migration",
      );
    }
    const completion = await openai.chat.completions.create({
      model: run.scoring_model,
      temperature: 0.1,
      messages: buildScoringMessages(promptCandidates, promptFeedback),
      response_format: {
        type: "json_schema",
        json_schema: SCORING_RESPONSE_SCHEMA,
      },
      max_completion_tokens: 3500,
    });
    const parsed = JSON.parse(
      completion.choices[0]?.message?.content ?? '{"pairs":[]}',
    ) as { pairs?: ScoredCandidateOutput[] };
    const latestContext = await loadContext(supabase, run.event_id);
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
    const verificationResults = await Promise.all(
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
          return {
            pair,
            status: verification.compatible
              ? ("passed" as const)
              : ("failed" as const),
            reason: verification.reason,
          };
        } catch {
          return null;
        }
      }),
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
    if (stored.length > 0) {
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
            : "Model omitted or returned invalid output",
        };
      });
    await Promise.all(
      terminalUpdates.map(async (item) => {
        const update = await supabase
          .from("matching_run_candidates")
          .update({ state: item.state, error_message: item.error_message })
          .eq("id", item.id);
        if (update.error) throw new Error(update.error.message);
      }),
    );
  } catch (error) {
    const message = sanitizeError(error);
    await Promise.all(
      candidates.map(async (candidate) => {
        const update = await supabase
          .from("matching_run_candidates")
          .update({
            state: candidate.attempts >= 3 ? "failed" : "queued",
            error_message: message,
          })
          .eq("id", candidate.id);
        if (update.error) throw new Error(update.error.message);
      }),
    );
  }

  await updateRunProgress(
    supabase,
    run,
    context.event.ai_match_surfacing_threshold,
  );
}

export async function advanceMatchingRun(
  supabase: SupabaseClient,
  runId: string,
  openai: OpenAI = getOpenAI(),
): Promise<MatchingRun> {
  const runResult = await supabase
    .from("matching_runs")
    .select("*")
    .eq("id", runId)
    .single<DbMatchingRun>();
  if (runResult.error || !runResult.data) {
    throw new Error(runResult.error?.message ?? "Matching run not found");
  }
  const run = runResult.data;
  if (["completed", "failed"].includes(run.status)) return toMatchingRun(run);

  try {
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
      await advanceScoring(supabase, openai, run);
    }
  } catch (error) {
    const retryCount = run.retry_count + 1;
    const message = sanitizeError(error);
    const update = await supabase
      .from("matching_runs")
      .update({
        retry_count: Math.min(retryCount, AI_MATCH_CALIBRATION.maxRetries),
        status:
          retryCount >= AI_MATCH_CALIBRATION.maxRetries ? "failed" : run.status,
        error_message: message,
        completed_at:
          retryCount >= AI_MATCH_CALIBRATION.maxRetries
            ? new Date().toISOString()
            : null,
      })
      .eq("id", run.id);
    if (update.error) throw new Error(update.error.message);
  }

  const refreshed = await supabase
    .from("matching_runs")
    .select("*")
    .eq("id", run.id)
    .single<DbMatchingRun>();
  if (refreshed.error || !refreshed.data) {
    throw new Error(
      refreshed.error?.message ?? "Failed to refresh matching run",
    );
  }
  return toMatchingRun(refreshed.data);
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
