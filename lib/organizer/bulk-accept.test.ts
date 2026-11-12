import { describe, expect, test } from "vitest";

import {
  addUnique,
  type BulkAcceptJob,
  bulkAcceptBodySchema,
  bulkAcceptProgress,
  FINISHED_VISIBLE_MS,
  jobIsActive,
  nextSlice,
  panelIsVisible,
} from "./bulk-accept";

const job = (over: Partial<BulkAcceptJob> = {}): BulkAcceptJob => ({
  id: "j1",
  status: "accepting",
  total: 100,
  accepted: 0,
  failed: 0,
  notified: 0,
  unsent: 0,
  errorMessage: null,
  createdAt: "2026-11-12T10:00:00.000Z",
  completedAt: null,
  ...over,
});

describe("bulkAcceptProgress", () => {
  test("accepting fills the first half", () => {
    expect(bulkAcceptProgress(job({ accepted: 40, failed: 10 }))).toEqual({
      stage: "accepting",
      done: 50,
      of: 100,
      percent: 25,
    });
  });

  test("emailing fills the second half, counted over the matches created", () => {
    expect(
      bulkAcceptProgress(
        job({ status: "emailing", accepted: 80, failed: 20, notified: 30 }),
      ),
    ).toMatchObject({ stage: "emailing", done: 30, of: 80, percent: 69 });
  });

  test("a finished job is 100%, whatever its counts", () => {
    expect(bulkAcceptProgress(job({ status: "completed" })).percent).toBe(100);
    expect(bulkAcceptProgress(job({ status: "failed" })).percent).toBe(100);
  });

  test("never divides by zero or goes past 100", () => {
    expect(
      bulkAcceptProgress(job({ status: "emailing", accepted: 0 })).percent,
    ).toBe(50);
    expect(
      bulkAcceptProgress(job({ accepted: 150 })).percent,
    ).toBeLessThanOrEqual(50);
  });
});

describe("panelIsVisible", () => {
  const now = Date.parse("2026-11-12T10:30:00.000Z");

  test("an unfinished job is always shown", () => {
    expect(panelIsVisible(job(), now, false)).toBe(true);
  });

  test("a finished job stays for ten minutes, then goes", () => {
    const completedAt = new Date(now - 60_000).toISOString();
    const old = new Date(now - FINISHED_VISIBLE_MS - 1000).toISOString();
    expect(
      panelIsVisible(job({ status: "completed", completedAt }), now, false),
    ).toBe(true);
    expect(
      panelIsVisible(
        job({ status: "completed", completedAt: old }),
        now,
        false,
      ),
    ).toBe(false);
  });

  test("dismissing hides it, and no job shows nothing", () => {
    expect(panelIsVisible(job(), now, true)).toBe(false);
    expect(panelIsVisible(null, now, false)).toBe(false);
  });
});

describe("helpers", () => {
  test("jobIsActive", () => {
    expect(jobIsActive("queued")).toBe(true);
    expect(jobIsActive("emailing")).toBe(true);
    expect(jobIsActive("completed")).toBe(false);
    expect(jobIsActive(undefined)).toBe(false);
  });

  test("nextSlice and addUnique work for resuming a chunk", () => {
    expect(nextSlice([1, 2, 3, 4, 5], 2, 2)).toEqual([3, 4]);
    expect(nextSlice([1, 2], 5, 2)).toEqual([]);
    expect(addUnique(["a", "b"], ["b", "c"])).toEqual(["a", "b", "c"]);
  });

  test("the request body must be a list of ids, not too long", () => {
    const id = "6f1c2d3e-0000-4000-8000-123456789abc";
    expect(
      bulkAcceptBodySchema.safeParse({ suggestionIds: [id] }).success,
    ).toBe(true);
    expect(bulkAcceptBodySchema.safeParse({ suggestionIds: [] }).success).toBe(
      false,
    );
    expect(
      bulkAcceptBodySchema.safeParse({ suggestionIds: ["nope"] }).success,
    ).toBe(false);
    expect(
      bulkAcceptBodySchema.safeParse({ suggestionIds: Array(5001).fill(id) })
        .success,
    ).toBe(false);
  });
});
