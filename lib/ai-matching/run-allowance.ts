/**
 * Whether an event may start a matching run (SRS FR-MAT-1 and FR-MAT-2).
 *
 * Two rules, both enforced on the server:
 *   - Matching needs 20 or more ready attendees.
 *   - At most 2 completed runs in any rolling 7 days. Failed, timed-out and
 *     spend-capped runs end as `failed`, so they never reach this list.
 *
 * This file only decides. The route counts ready attendees and loads the
 * completed runs, then asks it.
 */

export const MIN_READY_ATTENDEES = 20;
export const MAX_COMPLETED_RUNS_PER_WINDOW = 2;
export const RUN_WINDOW_DAYS = 7;

const DAY_MS = 24 * 60 * 60 * 1000;
const RUN_WINDOW_MS = RUN_WINDOW_DAYS * DAY_MS;

export type RunRefusal =
  | "event_closed"
  | "not_enough_ready"
  | "run_limit_reached";

export interface RunAllowance {
  readyCount: number;
  requiredCount: number;
  /** Completed runs inside the rolling window. */
  runsUsed: number;
  runsLeft: number;
  /** When a run slot frees up. Null while the event still has runs left. */
  nextAvailableAt: string | null;
  canStart: boolean;
  refusal: RunRefusal | null;
}

/** Start of the rolling window that ends at `now`. */
export function runWindowStart(now: Date): Date {
  return new Date(now.getTime() - RUN_WINDOW_MS);
}

export function evaluateRunAllowance(input: {
  readyCount: number;
  /** `completed_at` of the event's completed runs. Any age, any order. */
  completedAt: readonly string[];
  now: Date;
  /** A closed event never matches, whatever its counts say (FR-EVT-6). */
  eventClosed?: boolean;
}): RunAllowance {
  const cutoff = runWindowStart(input.now).getTime();
  const inWindow = input.completedAt
    .map((value) => new Date(value).getTime())
    .filter((time) => Number.isFinite(time) && time > cutoff)
    .sort((a, b) => a - b);

  const runsUsed = inWindow.length;
  const runsLeft = Math.max(0, MAX_COMPLETED_RUNS_PER_WINDOW - runsUsed);
  // A slot frees when the run that holds it leaves the window. With 2 slots and
  // 2 runs used, that is the older run; with more recorded, the oldest one
  // that still blocks.
  const blocking = inWindow[runsUsed - MAX_COMPLETED_RUNS_PER_WINDOW];
  const nextAvailableAt =
    runsLeft === 0 && blocking !== undefined
      ? new Date(blocking + RUN_WINDOW_MS).toISOString()
      : null;

  const refusal: RunRefusal | null = input.eventClosed
    ? "event_closed"
    : input.readyCount < MIN_READY_ATTENDEES
      ? "not_enough_ready"
      : runsLeft === 0
        ? "run_limit_reached"
        : null;

  return {
    readyCount: input.readyCount,
    requiredCount: MIN_READY_ATTENDEES,
    runsUsed,
    runsLeft,
    nextAvailableAt,
    canStart: refusal === null,
    refusal,
  };
}
