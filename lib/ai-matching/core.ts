import { createHash } from "node:crypto";
import { EMBEDDING_MODEL, SCORING_MODEL } from "@/lib/ai/models";

export const TRIGGERING_LENSES = [
  "semantic_expansion",
  "direct_intent",
  "indirect_intent",
  "outcome_acceleration",
  "context",
] as const;

export type TriggeringLens = (typeof TRIGGERING_LENSES)[number];
export type PairState = "pending" | "accepted" | "denied" | "manually_created";
export type MatchingRunStatus =
  | "queued"
  | "embedding"
  | "retrieving"
  | "scoring"
  | "explaining"
  | "completed"
  | "failed";

export const AI_MATCH_CALIBRATION = {
  storageFloor: 50,
  surfacingThreshold: 75,
  genericGiveCap: 59,
  /** FR-MAT-5: between 8 and 10. Start at 8 and keep it only if the measured cost fits NFR-4. */
  candidatesPerDream: 8,
  scoringBatchSize: 5,
  maxRetries: 3,
  feedbackPositiveLimit: 6,
  feedbackNegativeLimit: 6,
  promptVersion: "holistic-v6+compatibility-v1",
  embeddingModel: EMBEDDING_MODEL,
  scoringModel: SCORING_MODEL,
  scoreBands: [
    { min: 90, max: 100, label: "excellent" },
    { min: 75, max: 89, label: "strong" },
    { min: 60, max: 74, label: "workable" },
    { min: 50, max: 59, label: "borderline" },
  ],
  expectedDistribution: {
    excellent: "rare; normally no more than 5%",
    strong: "approximately 10-20%",
    workable: "approximately 20-30%",
    borderline: "approximately 15-25%",
    belowStorageFloor: "normally the largest group",
  },
} as const;

interface MatchingTextInput {
  kind: "dream" | "give";
  description: string;
  category?: string | null;
  tags?: string[] | null;
  occupation?: string | null;
  oneLiner?: string | null;
  /** Only present when the event has demographics_in_matching enabled. */
  location?: string | null;
  eventCategory?: string | null;
  eventLocation?: string | null;
}

export function buildMatchingText(input: MatchingTextInput): string {
  const fields = [
    `${input.kind}: ${input.description.trim()}`,
    input.category ? `category: ${input.category.trim()}` : null,
    input.tags?.length ? `tags: ${input.tags.join(", ")}` : null,
    input.occupation ? `occupation: ${input.occupation.trim()}` : null,
    input.oneLiner ? `profile: ${input.oneLiner.trim()}` : null,
    input.location ? `location: ${input.location.trim()}` : null,
    input.eventCategory
      ? `event category: ${input.eventCategory.trim()}`
      : null,
    input.eventLocation
      ? `event location: ${input.eventLocation.trim()}`
      : null,
  ];

  return fields.filter((field): field is string => Boolean(field)).join("\n");
}

export function hashMatchingText(text: string): string {
  return createHash("sha256").update(text).digest("hex");
}

export function parseEmbedding(value: string | number[]): number[] {
  if (Array.isArray(value)) return value.map(Number);
  const trimmed = value.trim();
  if (!trimmed.startsWith("[") || !trimmed.endsWith("]")) return [];
  if (trimmed === "[]") return [];
  return trimmed
    .slice(1, -1)
    .split(",")
    .map((part) => Number(part.trim()))
    .filter(Number.isFinite);
}

export function cosineSimilarity(left: number[], right: number[]): number {
  if (left.length === 0 || left.length !== right.length) return 0;
  let dot = 0;
  let leftMagnitude = 0;
  let rightMagnitude = 0;
  for (let index = 0; index < left.length; index++) {
    const leftValue = left[index] ?? 0;
    const rightValue = right[index] ?? 0;
    dot += leftValue * rightValue;
    leftMagnitude += leftValue * leftValue;
    rightMagnitude += rightValue * rightValue;
  }
  if (leftMagnitude === 0 || rightMagnitude === 0) return 0;
  return dot / (Math.sqrt(leftMagnitude) * Math.sqrt(rightMagnitude));
}

export interface CandidateRankingInput {
  giveId: string;
  dreamAttendeeId: string;
  giveAttendeeId: string;
  cosineSimilarity: number;
  dreamTags: string[];
  giveTags: string[];
  dreamCategory: string | null;
  giveCategory: string | null;
}

export interface RankedCandidate extends CandidateRankingInput {
  retrievalScore: number;
}

function tagOverlap(dreamTags: string[], giveTags: string[]): number {
  const dream = new Set(dreamTags.map((tag) => tag.trim().toLowerCase()));
  const give = new Set(giveTags.map((tag) => tag.trim().toLowerCase()));
  const union = new Set([...dream, ...give]);
  if (union.size === 0) return 0;
  let intersection = 0;
  for (const tag of dream) if (give.has(tag)) intersection++;
  return intersection / union.size;
}

export function rankCandidates(
  candidates: CandidateRankingInput[],
  limit: number = AI_MATCH_CALIBRATION.candidatesPerDream,
): RankedCandidate[] {
  return candidates
    .filter(
      (candidate) => candidate.dreamAttendeeId !== candidate.giveAttendeeId,
    )
    .map((candidate) => {
      const sameCategory =
        Boolean(candidate.dreamCategory) &&
        candidate.dreamCategory?.trim().toLowerCase() ===
          candidate.giveCategory?.trim().toLowerCase();
      return {
        ...candidate,
        retrievalScore:
          0.85 * candidate.cosineSimilarity +
          0.1 * tagOverlap(candidate.dreamTags, candidate.giveTags) +
          0.05 * Number(sameCategory),
      };
    })
    .sort(
      (left, right) =>
        right.retrievalScore - left.retrievalScore ||
        left.giveId.localeCompare(right.giveId),
    )
    .slice(0, limit);
}

export type FeedbackAction = "accept" | "reject" | "manual";

export interface FeedbackExample {
  id: string;
  eventId: string;
  action: FeedbackAction;
  timestamp: string;
  dreamId?: string;
  giveId?: string;
  dreamText?: string;
  giveText?: string;
  aiScore?: number | null;
  triggeringLens?: TriggeringLens | null;
}

function newestFirst(left: FeedbackExample, right: FeedbackExample): number {
  return right.timestamp.localeCompare(left.timestamp);
}

export function selectFeedbackExamples(
  feedback: FeedbackExample[],
  eventId: string,
): FeedbackExample[] {
  const eventFeedback = feedback.filter((item) => item.eventId === eventId);
  const negatives = eventFeedback
    .filter((item) => item.action === "reject")
    .sort(newestFirst)
    .slice(0, AI_MATCH_CALIBRATION.feedbackNegativeLimit);
  const accepts = eventFeedback
    .filter((item) => item.action === "accept")
    .sort(newestFirst);
  const manuals = eventFeedback
    .filter((item) => item.action === "manual")
    .sort(newestFirst);
  const positives = [...accepts.slice(0, 3), ...manuals.slice(0, 3)];
  const selectedIds = new Set(positives.map((item) => item.id));
  const remainingPositive = [...accepts, ...manuals]
    .filter((item) => !selectedIds.has(item.id))
    .sort(newestFirst)
    .slice(0, AI_MATCH_CALIBRATION.feedbackPositiveLimit - positives.length);

  return [...positives, ...remainingPositive, ...negatives];
}

export interface ScoringCandidate {
  dreamId: string;
  giveId: string;
  dreamAttendeeId: string;
  giveAttendeeId: string;
  dreamTextHash: string;
  giveTextHash: string;
}

export interface ScoredPairOutput {
  dream_id: string;
  give_id: string;
  helpfulness_score: number;
  triggering_lens: TriggeringLens;
  one_line_explanation: string;
}

export interface ScoredCandidateOutput {
  candidate_id: string;
  helpfulness_score: number;
  triggering_lens: TriggeringLens;
  one_line_explanation: string;
}

export function isSingleDreamBatch(
  candidates: ReadonlyMap<string, ScoringCandidate>,
): boolean {
  return (
    candidates.size > 0 &&
    new Set([...candidates.values()].map((candidate) => candidate.dreamId))
      .size === 1
  );
}

export function validateScoredPairs(
  outputs: readonly ScoredCandidateOutput[],
  candidates: ReadonlyMap<string, ScoringCandidate>,
): ScoredPairOutput[] {
  if (!isSingleDreamBatch(candidates)) return [];

  const valid: ScoredPairOutput[] = [];
  const seen = new Set<string>();

  for (const output of outputs) {
    const candidate = candidates.get(output.candidate_id);
    if (!candidate || seen.has(output.candidate_id)) continue;
    if (candidate.dreamAttendeeId === candidate.giveAttendeeId) continue;
    if (
      !Number.isInteger(output.helpfulness_score) ||
      output.helpfulness_score < 0 ||
      output.helpfulness_score > 100
    )
      continue;
    if (!TRIGGERING_LENSES.includes(output.triggering_lens)) continue;
    const explanation = output.one_line_explanation.trim();
    if (
      explanation.length === 0 ||
      explanation.length > 160 ||
      explanation.includes("\n")
    )
      continue;

    seen.add(output.candidate_id);
    valid.push({
      dream_id: candidate.dreamId,
      give_id: candidate.giveId,
      helpfulness_score: output.helpfulness_score,
      triggering_lens: output.triggering_lens,
      one_line_explanation: explanation,
    });
  }

  return valid;
}
