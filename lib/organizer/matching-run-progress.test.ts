import { describe, expect, test } from "vitest";

import {
  FINISHED_RUN_VISIBLE_MS,
  matchingRunProgress,
  runIsActive,
  runIsStale,
  runPanelIsVisible,
} from "./matching-run-progress";

const run = (over: Record<string, unknown> = {}) => ({
  status: "scoring" as const,
  processedCandidates: 0,
  totalCandidates: 320,
  completedAt: null as string | null,
  updatedAt: "2026-11-12T10:00:00.000Z",
  ...over,
});

describe("matchingRunProgress", () => {
  test("scoring fills most of the bar, from 10 to 90 percent", () => {
    expect(matchingRunProgress(run()).percent).toBe(10);
    expect(
      matchingRunProgress(run({ processedCandidates: 160 })),
    ).toMatchObject({
      stage: "scoring",
      percent: 50,
      done: 160,
      of: 320,
    });
    expect(matchingRunProgress(run({ processedCandidates: 320 })).percent).toBe(
      90,
    );
  });

  test("the stages before and after scoring sit at either end", () => {
    expect(matchingRunProgress(run({ status: "queued" })).stage).toBe(
      "preparing",
    );
    expect(matchingRunProgress(run({ status: "retrieving" })).percent).toBe(8);
    expect(matchingRunProgress(run({ status: "explaining" }))).toMatchObject({
      stage: "explaining",
      percent: 92,
    });
    expect(matchingRunProgress(run({ status: "completed" })).percent).toBe(100);
    expect(matchingRunProgress(run({ status: "failed" })).stage).toBe("failed");
  });

  test("never divides by zero or goes past the total", () => {
    expect(matchingRunProgress(run({ totalCandidates: 0 })).percent).toBe(10);
    expect(matchingRunProgress(run({ processedCandidates: 999 })).done).toBe(
      320,
    );
  });
});

describe("runPanelIsVisible", () => {
  const now = Date.parse("2026-11-12T10:30:00.000Z");

  test("a run in progress is always shown", () => {
    expect(runPanelIsVisible(run(), now, false)).toBe(true);
  });

  test("a finished run stays ten minutes, then goes; dismissing hides it", () => {
    const recent = new Date(now - 60_000).toISOString();
    const old = new Date(now - FINISHED_RUN_VISIBLE_MS - 1000).toISOString();
    expect(
      runPanelIsVisible(
        run({ status: "completed", completedAt: recent }),
        now,
        false,
      ),
    ).toBe(true);
    expect(
      runPanelIsVisible(
        run({ status: "completed", completedAt: old }),
        now,
        false,
      ),
    ).toBe(false);
    expect(runPanelIsVisible(run(), now, true)).toBe(false);
    expect(runPanelIsVisible(null, now, false)).toBe(false);
  });
});

describe("runIsStale", () => {
  const now = Date.parse("2026-11-12T10:01:00.000Z");

  test("only an active run that has not moved is stale", () => {
    expect(runIsActive("scoring")).toBe(true);
    expect(runIsStale(run(), now, 30_000)).toBe(true);
    expect(
      runIsStale(run({ updatedAt: "2026-11-12T10:00:50.000Z" }), now, 30_000),
    ).toBe(false);
    expect(runIsStale(run({ status: "completed" }), now, 30_000)).toBe(false);
  });
});
