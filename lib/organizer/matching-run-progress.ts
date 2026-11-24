/**
 * What the matching progress panel shows for a run. Pure, so it can be tested
 * without a browser or a database.
 */

import type { MatchingRun } from "@/types/entities";

type Status = MatchingRun["status"];

const ACTIVE: readonly Status[] = [
  "queued",
  "embedding",
  "retrieving",
  "scoring",
  "explaining",
];

export function runIsActive(status: Status | undefined): boolean {
  return status !== undefined && ACTIVE.includes(status);
}

export type RunStage =
  | "preparing"
  | "scoring"
  | "explaining"
  | "completed"
  | "failed";

export interface RunProgress {
  stage: RunStage;
  /** 0 to 100. Scoring is most of the work, so it fills most of the bar. */
  percent: number;
  /** Pairs scored so far and in all; only meaningful while scoring. */
  done: number;
  of: number;
}

export function matchingRunProgress(
  run: Pick<MatchingRun, "status" | "processedCandidates" | "totalCandidates">,
): RunProgress {
  const of = Math.max(0, run.totalCandidates);
  const done = Math.min(of, Math.max(0, run.processedCandidates));
  switch (run.status) {
    case "completed":
      return { stage: "completed", percent: 100, done: of, of };
    case "failed":
      return { stage: "failed", percent: 100, done, of };
    case "explaining":
      return { stage: "explaining", percent: 92, done: of, of };
    case "scoring":
      return {
        stage: "scoring",
        percent: Math.round(10 + (of > 0 ? (done / of) * 80 : 0)),
        done,
        of,
      };
    default:
      return {
        stage: "preparing",
        percent: run.status === "retrieving" ? 8 : 4,
        done: 0,
        of,
      };
  }
}

/** A finished run stays on screen this long, unless it is dismissed first. */
export const FINISHED_RUN_VISIBLE_MS = 10 * 60 * 1000;

export function runPanelIsVisible(
  run: Pick<MatchingRun, "status" | "completedAt"> | null | undefined,
  now: number,
  dismissed: boolean,
): boolean {
  if (!run || dismissed) return false;
  if (runIsActive(run.status)) return true;
  const finished = run.completedAt ? new Date(run.completedAt).getTime() : 0;
  return finished > 0 && now - finished < FINISHED_RUN_VISIBLE_MS;
}

/** True when nothing has moved the run for a while, so the panel should nudge it. */
export function runIsStale(
  run: Pick<MatchingRun, "status" | "updatedAt">,
  now: number,
  afterMs: number,
): boolean {
  return (
    runIsActive(run.status) && now - new Date(run.updatedAt).getTime() > afterMs
  );
}

type RunRead = Pick<
  MatchingRun,
  "id" | "status" | "processedCandidates" | "createdAt" | "updatedAt"
>;

const FINISHED: readonly Status[] = ["completed", "failed"];

/**
 * Of two reads of a matching run, the one to show. The page has two: the reply
 * to its own start and advance calls, which can be minutes apart now that an
 * advance call works for a time budget, and a poll of the server every few
 * seconds. Showing the newer one keeps the bar moving.
 *
 * Reads of different runs: the newer run. Reads of the same run: a finished
 * run beats an unfinished one, then the later update wins, and on a tie the
 * one with more pairs scored, so the count never steps backwards.
 */
export function newerRun<T extends RunRead>(
  a: T | null | undefined,
  b: T | null | undefined,
): T | null {
  if (!a) return b ?? null;
  if (!b) return a;
  if (a.id !== b.id) {
    return new Date(b.createdAt).getTime() > new Date(a.createdAt).getTime()
      ? b
      : a;
  }
  const aDone = FINISHED.includes(a.status);
  const bDone = FINISHED.includes(b.status);
  if (aDone !== bDone) return aDone ? a : b;
  const byTime =
    new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
  if (byTime !== 0) return byTime > 0 ? b : a;
  return b.processedCandidates > a.processedCandidates ? b : a;
}
