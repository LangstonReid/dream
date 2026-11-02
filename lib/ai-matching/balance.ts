/**
 * Match balancing after scoring (SRS FR-MAT-4 and FR-MAT-7).
 *
 * Given every scored pair an event holds, decide which ones the organizer is
 * asked to review:
 *   1. Each person gets at most 7 matches, or the lower limit the organizer set
 *      (never below 3). Mutual pairs rank first, then the higher score.
 *   2. Anyone under 3 gets the best remaining pairs from the next band down,
 *      so a person is brought up to 3 where possible. Those pairs are flagged
 *      so the organizer sees they sit below the event's strictness.
 *   3. Anyone still under 3 is listed as needing a manual match.
 *
 * A mutual pair is two matches between the same two people: A's give meets B's
 * dream, and B's give meets A's dream.
 *
 * Pure: no database, no model. balancing.ts loads the pairs and saves the result.
 */

import { AI_MATCH_CALIBRATION } from "./core";

import {
  clampMaxMatches,
  MAX_MATCHES_PER_PERSON,
  MIN_MATCHES_PER_PERSON,
} from "./match-limits";

export { MAX_MATCHES_PER_PERSON, MIN_MATCHES_PER_PERSON };

export type ScoreBand =
  (typeof AI_MATCH_CALIBRATION.scoreBands)[number]["label"];

export interface BalanceCandidate {
  id: string;
  /** The person whose Give meets the dream. */
  giverId: string;
  /** The person whose Dream is met. */
  dreamerId: string;
  score: number;
  createdAt: string;
}

export interface BalancedSuggestion {
  id: string;
  /** True when the organizer is asked to review this pair. */
  shown: boolean;
  /** True when it was pulled in from the next band down to reach 3. */
  addedToReachMinimum: boolean;
  isMutual: boolean;
  band: ScoreBand | null;
}

export interface BalanceResult {
  suggestions: BalancedSuggestion[];
  /** People still under 3 matches after balancing, with how many they have. */
  needsManualMatch: Array<{ attendeeId: string; matchCount: number }>;
}

/** Score band a score falls in, or null below the lowest stored band. */
export function bandFor(score: number): ScoreBand | null {
  const band = AI_MATCH_CALIBRATION.scoreBands.find(
    (candidate) => score >= candidate.min && score <= candidate.max,
  );
  return band?.label ?? null;
}

/**
 * Lowest score of the band just below `threshold`, or null when there is none.
 * Strictest (75) pulls from 60 to 74, middle (60) from 50 to 59, and loosest
 * (50) has nothing lower: 50 is the lowest score stored.
 */
export function nextBandFloor(threshold: number): number | null {
  const floors = AI_MATCH_CALIBRATION.scoreBands
    .map((band) => band.min)
    .filter((floor) => floor < threshold);
  return floors.length > 0 ? Math.max(...floors) : null;
}

type Ranked = BalanceCandidate & { isMutual: boolean };

function byPriority(a: Ranked, b: Ranked): number {
  return (
    Number(b.isMutual) - Number(a.isMutual) ||
    b.score - a.score ||
    a.createdAt.localeCompare(b.createdAt) ||
    a.id.localeCompare(b.id)
  );
}

export function balanceMatches(input: {
  candidates: readonly BalanceCandidate[];
  /** Matches each person already has, from earlier runs or manual matching. */
  existingMatchCounts: ReadonlyMap<string, number>;
  /** Everyone in the room, so people with no pairs at all are still counted. */
  readyAttendeeIds: readonly string[];
  /** The event's strictness, as a score. */
  threshold: number;
  /** The organizer's limit per person, 3 to 7. Missing means 7. */
  maxPerPerson?: number;
}): BalanceResult {
  const maxPerPerson = clampMaxMatches(input.maxPerPerson);
  const directed = new Set(
    input.candidates.map((row) => `${row.giverId}>${row.dreamerId}`),
  );
  const ranked: Ranked[] = input.candidates
    .map((row) => ({
      ...row,
      isMutual: directed.has(`${row.dreamerId}>${row.giverId}`),
    }))
    .sort(byPriority);

  const counts = new Map(input.existingMatchCounts);
  const total = (id: string): number => counts.get(id) ?? 0;
  const canTake = (row: Ranked): boolean =>
    total(row.giverId) < maxPerPerson && total(row.dreamerId) < maxPerPerson;

  const shown = new Set<string>();
  const added = new Set<string>();
  const take = (row: Ranked, pulledIn: boolean): void => {
    counts.set(row.giverId, total(row.giverId) + 1);
    counts.set(row.dreamerId, total(row.dreamerId) + 1);
    shown.add(row.id);
    if (pulledIn) added.add(row.id);
  };

  // 1. Pairs at or above the strictness, best first, within 7 per person.
  for (const row of ranked) {
    if (row.score >= input.threshold && canTake(row)) take(row, false);
  }

  // 2. Bring anyone under 3 up from the next band down.
  const floor = nextBandFloor(input.threshold);
  const everyone = new Set<string>(input.readyAttendeeIds);
  for (const row of ranked) {
    everyone.add(row.giverId);
    everyone.add(row.dreamerId);
  }
  if (floor !== null) {
    const pullable = ranked.filter(
      (row) => row.score >= floor && row.score < input.threshold,
    );
    const byPerson = new Map<string, Ranked[]>();
    for (const row of pullable) {
      for (const person of [row.giverId, row.dreamerId]) {
        const list = byPerson.get(person) ?? [];
        list.push(row);
        byPerson.set(person, list);
      }
    }
    // The people furthest from 3 go first.
    const needing = [...everyone]
      .filter((person) => total(person) < MIN_MATCHES_PER_PERSON)
      .sort((a, b) => total(a) - total(b) || a.localeCompare(b));
    for (const person of needing) {
      for (const row of byPerson.get(person) ?? []) {
        if (total(person) >= MIN_MATCHES_PER_PERSON) break;
        if (!shown.has(row.id) && canTake(row)) take(row, true);
      }
    }
  }

  // 3. Whoever is still under 3 needs a manual match.
  const needsManualMatch = [...everyone]
    .filter((person) => total(person) < MIN_MATCHES_PER_PERSON)
    .sort((a, b) => total(a) - total(b) || a.localeCompare(b))
    .map((attendeeId) => ({ attendeeId, matchCount: total(attendeeId) }));

  return {
    suggestions: ranked.map((row) => ({
      id: row.id,
      shown: shown.has(row.id),
      addedToReachMinimum: added.has(row.id),
      isMutual: row.isMutual,
      band: bandFor(row.score),
    })),
    needsManualMatch,
  };
}
