import { describe, expect, test } from "vitest";

import { rateLimit } from "./rate-limit";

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
