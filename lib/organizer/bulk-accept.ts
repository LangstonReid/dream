/**
 * "Accept many suggestions" as a background job. This file holds what the
 * server worker, the routes and the progress panel share, and nothing that
 * touches the database or the browser, so it can be tested on its own.
 */

import { z } from "zod";

export type BulkAcceptStatus =
  | "queued"
  | "accepting"
  | "emailing"
  | "completed"
  | "failed";

/** What the panel needs to know about a job. */
export interface BulkAcceptJob {
  id: string;
  status: BulkAcceptStatus;
  total: number;
  accepted: number;
  failed: number;
  notified: number;
  unsent: number;
  errorMessage: string | null;
  createdAt: string;
  completedAt: string | null;
}

/** The most suggestions one click can queue. */
export const BULK_ACCEPT_MAX = 5000;

export const bulkAcceptBodySchema = z.object({
  suggestionIds: z.array(z.string().uuid()).min(1).max(BULK_ACCEPT_MAX),
});

export const ACTIVE_STATUSES: readonly BulkAcceptStatus[] = [
  "queued",
  "accepting",
  "emailing",
];

export function jobIsActive(status: BulkAcceptStatus | undefined): boolean {
  return status !== undefined && ACTIVE_STATUSES.includes(status);
}

/** The next `size` items from `cursor`, for a worker that works in chunks. */
export function nextSlice<T>(
  items: readonly T[],
  cursor: number,
  size: number,
) {
  return items.slice(cursor, cursor + size);
}

/** Order-preserving union, for adding match ids a repeated chunk returns again. */
export function addUnique(
  existing: readonly string[],
  added: readonly string[],
) {
  return [...new Set([...existing, ...added])];
}

export interface BulkAcceptProgress {
  stage: "accepting" | "emailing" | "done";
  /** Items finished in the current stage. */
  done: number;
  /** Items in the current stage. */
  of: number;
  /** 0 to 100 across both stages: matches count for half, emails for half. */
  percent: number;
}

export function bulkAcceptProgress(job: BulkAcceptJob): BulkAcceptProgress {
  if (job.status === "completed" || job.status === "failed") {
    return { stage: "done", done: job.total, of: job.total, percent: 100 };
  }
  if (job.status === "emailing") {
    const of = Math.max(1, job.accepted);
    const done = Math.min(of, job.notified + job.unsent);
    return {
      stage: "emailing",
      done,
      of,
      percent: Math.round(50 + (done / of) * 50),
    };
  }
  const of = Math.max(1, job.total);
  const done = Math.min(of, job.accepted + job.failed);
  return {
    stage: "accepting",
    done,
    of,
    percent: Math.round((done / of) * 50),
  };
}

/** A finished job stays on screen this long, unless it is dismissed first. */
export const FINISHED_VISIBLE_MS = 10 * 60 * 1000;

export function panelIsVisible(
  job: BulkAcceptJob | null | undefined,
  now: number,
  dismissed: boolean,
): boolean {
  if (!job || dismissed) return false;
  if (jobIsActive(job.status)) return true;
  const finished = job.completedAt ? new Date(job.completedAt).getTime() : 0;
  return finished > 0 && now - finished < FINISHED_VISIBLE_MS;
}
