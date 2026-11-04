import { describe, expect, test } from "vitest";

import { smtpFailure } from "./_smtp";

describe("smtpFailure", () => {
  test("a 4xx reply is a rate limit and is retried", () => {
    const f = smtpFailure({
      responseCode: 421,
      response: "421 4.7.0 slow down",
    });
    expect(f).toMatchObject({ statusCode: 429, retryable: true });
  });

  test("a 5xx reply is a refusal and is not retried", () => {
    const f = smtpFailure({
      responseCode: 554,
      response: "554 5.7.1 message refused by policy",
    });
    expect(f).toMatchObject({ statusCode: 422, retryable: false });
    expect(f.errorCode).toBeUndefined();
  });

  test("Gmail's daily limit has its own code", () => {
    const f = smtpFailure({
      responseCode: 550,
      response: "550 5.4.5 Daily user sending limit exceeded",
    });
    expect(f).toMatchObject({
      errorCode: "provider_daily_limit",
      retryable: false,
    });
  });

  test("a refused address is told apart, a policy refusal is not", () => {
    for (const response of [
      "550 5.1.1 The email account that you tried to reach does not exist",
      "550 5.1.2 Domain not found",
      "553 5.1.3 Invalid address",
    ])
      expect(smtpFailure({ responseCode: 550, response }).errorCode).toBe(
        "address_rejected",
      );
    expect(
      smtpFailure({
        responseCode: 550,
        response: "550 5.7.1 Message rejected as spam",
      }).errorCode,
    ).toBeUndefined();
  });

  test("a failed login is not retried", () => {
    const f = smtpFailure({ code: "EAUTH", message: "Invalid login" });
    expect(f).toMatchObject({ errorCode: "auth_failed", retryable: false });
  });

  test("a connection that drops before the body is retried", () => {
    const f = smtpFailure({
      code: "ETIMEDOUT",
      command: "CONN",
      message: "timeout",
    });
    expect(f).toMatchObject({ errorCode: "send_failed", retryable: true });
  });

  test("a connection that drops during the body is not retried", () => {
    const f = smtpFailure({
      code: "ESOCKET",
      command: "DATA",
      message: "reset",
    });
    expect(f.retryable).toBe(false);
  });
});
