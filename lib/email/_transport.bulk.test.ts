import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

const calls: number[] = [];
const keys: Array<string | undefined> = [];
let failTimes = 0;

vi.mock("resend", () => ({
  Resend: class {
    emails = {
      send: async (
        _payload: unknown,
        options?: { idempotencyKey?: string },
      ) => {
        calls.push(Date.now());
        keys.push(options?.idempotencyKey);
        if (failTimes > 0) {
          failTimes -= 1;
          return {
            data: null,
            error: { message: "slow down", statusCode: 429 },
          };
        }
        return { data: { id: "msg_1" }, error: null };
      },
    };
  },
}));

import { runAsBulk, sendEmail } from "./_transport";

const mail = { to: "a@resend.dev", subject: "s", html: "<p>x</p>" };

describe("sendEmail inside a bulk run", () => {
  beforeEach(() => {
    calls.length = 0;
    keys.length = 0;
    failTimes = 0;
    process.env.RESEND_API_KEY = "re_test";
    process.env.EMAIL_SENDS_PER_SECOND = "5";
  });
  afterEach(() => {
    delete process.env.RESEND_API_KEY;
    delete process.env.EMAIL_SENDS_PER_SECOND;
  });

  test("spaces sends at the configured rate", async () => {
    await runAsBulk(() =>
      Promise.all([sendEmail(mail), sendEmail(mail), sendEmail(mail)]),
    );
    expect(calls).toHaveLength(3);
    // 5 a second is one every 200ms. Allow a little timer slack.
    expect(calls[1] - calls[0]).toBeGreaterThanOrEqual(180);
    expect(calls[2] - calls[1]).toBeGreaterThanOrEqual(180);
  });

  test("a send outside a bulk run is not held back", async () => {
    await Promise.all([sendEmail(mail), sendEmail(mail), sendEmail(mail)]);
    expect(calls[2] - calls[0]).toBeLessThan(100);
  });

  test("retries a rate limit and reports the tries", async () => {
    failTimes = 1;
    const result = await sendEmail(mail);
    expect(result.success).toBe(true);
    expect(result.attempts).toBe(2);
  });

  test("gives up with a rate_limited code after three tries", async () => {
    failTimes = 5;
    const result = await sendEmail(mail);
    expect(result.success).toBe(false);
    expect(result.errorCode).toBe("rate_limited");
    expect(result.attempts).toBe(3);
  });

  test("every try of one message carries the same idempotency key", async () => {
    failTimes = 2;
    await sendEmail(mail);
    expect(keys).toHaveLength(3);
    expect(keys[0]).toBeTruthy();
    expect(new Set(keys).size).toBe(1);
  });

  test("two different messages get different keys", async () => {
    await sendEmail(mail);
    await sendEmail(mail);
    expect(keys[0]).not.toBe(keys[1]);
  });
});
