import { describe, expect, test } from "vitest";

import { evaluateRunAllowance, runWindowStart } from "./run-allowance";

const NOW = new Date("2026-11-10T12:00:00.000Z");

function daysAgo(days: number): string {
  return new Date(NOW.getTime() - days * 24 * 60 * 60 * 1000).toISOString();
}

describe("evaluateRunAllowance: the 20 ready gate", () => {
  test("19 ready attendees cannot start a run", () => {
    const result = evaluateRunAllowance({
      readyCount: 19,
      completedAt: [],
      now: NOW,
    });
    expect(result.canStart).toBe(false);
    expect(result.refusal).toBe("not_enough_ready");
    expect(result.readyCount).toBe(19);
    expect(result.requiredCount).toBe(20);
  });

  test("20 ready attendees can start a run", () => {
    const result = evaluateRunAllowance({
      readyCount: 20,
      completedAt: [],
      now: NOW,
    });
    expect(result.canStart).toBe(true);
    expect(result.refusal).toBeNull();
  });

  test("the ready gate is reported before the run limit", () => {
    const result = evaluateRunAllowance({
      readyCount: 5,
      completedAt: [daysAgo(1), daysAgo(2)],
      now: NOW,
    });
    expect(result.refusal).toBe("not_enough_ready");
  });
});

describe("evaluateRunAllowance: 2 completed runs per rolling 7 days", () => {
  test("a new event has both runs left and no next time", () => {
    const result = evaluateRunAllowance({
      readyCount: 25,
      completedAt: [],
      now: NOW,
    });
    expect(result.runsUsed).toBe(0);
    expect(result.runsLeft).toBe(2);
    expect(result.nextAvailableAt).toBeNull();
  });

  test("one completed run leaves one run", () => {
    const result = evaluateRunAllowance({
      readyCount: 25,
      completedAt: [daysAgo(1)],
      now: NOW,
    });
    expect(result.runsLeft).toBe(1);
    expect(result.canStart).toBe(true);
    expect(result.nextAvailableAt).toBeNull();
  });

  test("a third run inside 7 days is refused", () => {
    const result = evaluateRunAllowance({
      readyCount: 25,
      completedAt: [daysAgo(1), daysAgo(3)],
      now: NOW,
    });
    expect(result.canStart).toBe(false);
    expect(result.refusal).toBe("run_limit_reached");
    expect(result.runsLeft).toBe(0);
  });

  test("the next run opens 7 days after the older of the two runs", () => {
    const older = daysAgo(5);
    const result = evaluateRunAllowance({
      readyCount: 25,
      completedAt: [daysAgo(1), older],
      now: NOW,
    });
    expect(result.nextAvailableAt).toBe(
      new Date(
        new Date(older).getTime() + 7 * 24 * 60 * 60 * 1000,
      ).toISOString(),
    );
  });

  test("runs older than 7 days no longer count", () => {
    const result = evaluateRunAllowance({
      readyCount: 25,
      completedAt: [daysAgo(8), daysAgo(1)],
      now: NOW,
    });
    expect(result.runsUsed).toBe(1);
    expect(result.canStart).toBe(true);
  });

  test("a run completed exactly 7 days ago has left the window", () => {
    expect(runWindowStart(NOW).toISOString()).toBe(daysAgo(7));
    const result = evaluateRunAllowance({
      readyCount: 25,
      completedAt: [daysAgo(7), daysAgo(1)],
      now: NOW,
    });
    expect(result.runsUsed).toBe(1);
    expect(result.canStart).toBe(true);
  });

  test("order of the input does not matter", () => {
    const a = evaluateRunAllowance({
      readyCount: 25,
      completedAt: [daysAgo(5), daysAgo(1)],
      now: NOW,
    });
    const b = evaluateRunAllowance({
      readyCount: 25,
      completedAt: [daysAgo(1), daysAgo(5)],
      now: NOW,
    });
    expect(a).toEqual(b);
  });
});

describe("evaluateRunAllowance: a closed event", () => {
  test("a closed event cannot start a run, however many are ready", () => {
    const result = evaluateRunAllowance({
      readyCount: 300,
      completedAt: [],
      now: NOW,
      eventClosed: true,
    });
    expect(result.canStart).toBe(false);
    expect(result.refusal).toBe("event_closed");
  });

  test("closing is reported before the ready gate and the run limit", () => {
    const result = evaluateRunAllowance({
      readyCount: 3,
      completedAt: [daysAgo(1), daysAgo(2)],
      now: NOW,
      eventClosed: true,
    });
    expect(result.refusal).toBe("event_closed");
  });

  test("an open event is unaffected", () => {
    const result = evaluateRunAllowance({
      readyCount: 20,
      completedAt: [],
      now: NOW,
      eventClosed: false,
    });
    expect(result.canStart).toBe(true);
  });
});
