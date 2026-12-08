import { describe, expect, test } from "vitest";

import {
  CAP_REACHED_CODE,
  createDailyCap,
  parseDailyCap,
  utcDayStart,
} from "./daily-cap";
import { createThrottle, MAX_SEND_ATTEMPTS, retryDecision } from "./throttle";

describe("createThrottle", () => {
  test("spaces calls that arrive together, in order", async () => {
    const waits: number[] = [];
    const throttle = createThrottle({
      perSecond: 2,
      now: () => 1000,
      sleep: async (ms) => {
        waits.push(ms);
      },
    });
    await Promise.all([throttle.wait(), throttle.wait(), throttle.wait()]);
    // The first goes straight away, the next two wait 500ms and 1000ms.
    expect(waits).toEqual([500, 1000]);
  });

  test("does not wait when calls are already far apart", async () => {
    let clock = 0;
    const waits: number[] = [];
    const throttle = createThrottle({
      perSecond: 2,
      now: () => clock,
      sleep: async (ms) => {
        waits.push(ms);
      },
    });
    await throttle.wait();
    clock += 5000;
    await throttle.wait();
    expect(waits).toEqual([]);
  });
});

describe("retryDecision", () => {
  test("retries a rate limit with a growing delay", () => {
    expect(retryDecision({ attempt: 1, statusCode: 429 })).toEqual({
      retry: true,
      delayMs: 500,
    });
    expect(retryDecision({ attempt: 2, statusCode: 429 })).toEqual({
      retry: true,
      delayMs: 1500,
    });
  });

  test("retries provider errors and network failures", () => {
    expect(retryDecision({ attempt: 1, statusCode: 503 }).retry).toBe(true);
    expect(retryDecision({ attempt: 1, statusCode: null }).retry).toBe(true);
  });

  test("does not retry a rejected request", () => {
    expect(retryDecision({ attempt: 1, statusCode: 422 }).retry).toBe(false);
    expect(retryDecision({ attempt: 1, statusCode: 403 }).retry).toBe(false);
  });

  test("gives up after the last attempt", () => {
    expect(
      retryDecision({ attempt: MAX_SEND_ATTEMPTS, statusCode: 429 }).retry,
    ).toBe(false);
  });
});

describe("daily cap", () => {
  test("no cap configured means every send fits", async () => {
    const cap = createDailyCap({
      cap: null,
      loadSentToday: async () => 999999,
    });
    expect(await cap.tryReserve()).toBe(true);
  });

  test("stops exactly at the cap, counting what already went out", async () => {
    let loads = 0;
    const cap = createDailyCap({
      cap: 5,
      loadSentToday: async () => {
        loads += 1;
        return 3;
      },
    });
    expect(await cap.tryReserve()).toBe(true);
    expect(await cap.tryReserve()).toBe(true);
    expect(await cap.tryReserve()).toBe(false);
    expect(await cap.tryReserve()).toBe(false);
    // One query for the whole run, not one per email.
    expect(loads).toBe(1);
  });

  test("reads the cap from the environment value", () => {
    expect(parseDailyCap(undefined)).toBeNull();
    expect(parseDailyCap("")).toBeNull();
    expect(parseDailyCap("abc")).toBeNull();
    expect(parseDailyCap("0")).toBeNull();
    expect(parseDailyCap("3000")).toBe(3000);
  });

  test("the day starts at midnight UTC", () => {
    expect(utcDayStart(new Date("2026-11-06T23:59:59Z"))).toBe(
      "2026-11-06T00:00:00.000Z",
    );
  });

  test("the failure code is stable for reports", () => {
    expect(CAP_REACHED_CODE).toBe("daily_cap_reached");
  });
});
