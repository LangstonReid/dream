import type { NextRequest } from "next/server";
import { describe, expect, test } from "vitest";

import { matchRequests } from "@/lib/copy/matches";
import { limitAttendeeAi, rateLimit, tooManyRequests } from "./rate-limit";

describe("rateLimit (memory fallback)", () => {
  test("allows up to the limit then blocks with a retry hint", async () => {
    const key = `test-${Math.random()}`;
    for (let i = 0; i < 3; i++) {
      const r = await rateLimit(key, 3, 60);
      expect(r.ok).toBe(true);
    }
    const blocked = await rateLimit(key, 3, 60);
    expect(blocked.ok).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
    expect(blocked.remaining).toBe(0);
  });

  test("keys are independent", async () => {
    const a = `a-${Math.random()}`;
    const b = `b-${Math.random()}`;
    await rateLimit(a, 1, 60);
    expect((await rateLimit(a, 1, 60)).ok).toBe(false);
    expect((await rateLimit(b, 1, 60)).ok).toBe(true);
  });
});

function requestFrom(ip: string): NextRequest {
  return {
    headers: new Headers({ "x-forwarded-for": ip }),
  } as unknown as NextRequest;
}

describe("limitAttendeeAi", () => {
  test("allows 30 calls per attendee an hour, from any address", async () => {
    const attendee = `attendee-${Math.random()}`;
    for (let i = 0; i < 30; i++) {
      const ip = `10.0.${Math.floor(i / 250)}.${i % 250}`;
      expect(await limitAttendeeAi(requestFrom(ip), "test-ai", attendee)).toBe(
        null,
      );
    }
    const wait = await limitAttendeeAi(
      requestFrom("10.9.9.9"),
      "test-ai",
      attendee,
    );
    expect(wait).toBeGreaterThan(0);
  });

  test("allows 60 calls per address an hour, across attendees", async () => {
    const ip = `10.1.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}`;
    const scope = `test-ip-${Math.random()}`;
    for (let i = 0; i < 60; i++) {
      expect(await limitAttendeeAi(requestFrom(ip), scope, `a-${i}`)).toBe(
        null,
      );
    }
    expect(
      await limitAttendeeAi(requestFrom(ip), scope, "a-new"),
    ).toBeGreaterThan(0);
  });
});

describe("tooManyRequests", () => {
  test("answers 429 with the wait and the plain message", async () => {
    const response = tooManyRequests(42);
    expect(response.status).toBe(429);
    expect(response.headers.get("Retry-After")).toBe("42");
    expect(await response.json()).toEqual({
      data: null,
      success: false,
      message: matchRequests.rateLimited,
    });
  });
});
