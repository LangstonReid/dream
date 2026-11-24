import { describe, expect, test } from "vitest";

import {
  FINISHED_RUN_VISIBLE_MS,
  matchingRunProgress,
  newerRun,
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

describe("newerRun", () => {
  const read = (over: Record<string, unknown> = {}) => ({
    id: "run-1",
    status: "scoring" as const,
    processedCandidates: 0,
    createdAt: "2026-11-24T10:00:00.000Z",
    updatedAt: "2026-11-24T10:05:00.000Z",
    ...over,
  });

  test("shows the only read there is", () => {
    const a = read();
    expect(newerRun(a, null)).toBe(a);
    expect(newerRun(undefined, a)).toBe(a);
    expect(newerRun(null, undefined)).toBeNull();
  });

  test("the poll replaces the reply to the start call once the run has moved on", () => {
    const fromStart = read({
      status: "queued",
      updatedAt: "2026-11-24T10:00:01.000Z",
    });
    const polled = read({
      processedCandidates: 11984,
      updatedAt: "2026-11-24T10:08:49.000Z",
    });
    expect(newerRun(fromStart, polled)).toBe(polled);
    expect(newerRun(polled, fromStart)).toBe(polled);
  });

  test("a reply that arrives late does not pull the bar back", () => {
    const polled = read({
      processedCandidates: 14088,
      updatedAt: "2026-11-24T10:09:10.000Z",
    });
    const lateReply = read({
      processedCandidates: 9000,
      updatedAt: "2026-11-24T10:07:00.000Z",
    });
    expect(newerRun(polled, lateReply)).toBe(polled);
    expect(newerRun(lateReply, polled)).toBe(polled);
  });

  test("on the same update time, the read with more pairs scored wins", () => {
    const low = read({ processedCandidates: 100 });
    const high = read({ processedCandidates: 400 });
    expect(newerRun(low, high)).toBe(high);
    expect(newerRun(high, low)).toBe(high);
  });

  test("a finished run beats an unfinished read of it", () => {
    const done = read({
      status: "completed",
      processedCandidates: 24000,
      updatedAt: "2026-11-24T10:12:03.000Z",
    });
    const stale = read({
      status: "scoring",
      processedCandidates: 24000,
      updatedAt: "2026-11-24T10:12:30.000Z",
    });
    expect(newerRun(stale, done)).toBe(done);
    expect(newerRun(done, stale)).toBe(done);
  });

  test("reads of different runs: the newer run, whatever its progress", () => {
    const old = read({
      id: "old",
      status: "completed",
      processedCandidates: 24000,
      createdAt: "2026-11-24T09:00:00.000Z",
      updatedAt: "2026-11-24T09:12:00.000Z",
    });
    const fresh = read({
      id: "new",
      status: "queued",
      createdAt: "2026-11-24T10:04:34.000Z",
      updatedAt: "2026-11-24T10:04:34.000Z",
    });
    expect(newerRun(old, fresh)).toBe(fresh);
    expect(newerRun(fresh, old)).toBe(fresh);
  });
});
