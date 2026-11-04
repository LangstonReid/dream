import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

const sent: Array<Record<string, unknown>> = [];
let failWith: Record<string, unknown> | null = null;
let failTimes = 0;

vi.mock("nodemailer", () => ({
  default: {
    createTransport: () => ({
      sendMail: async (message: Record<string, unknown>) => {
        sent.push(message);
        if (failWith && failTimes > 0) {
          failTimes -= 1;
          throw Object.assign(new Error("smtp"), failWith);
        }
        return { messageId: "<id@dream.inc>" };
      },
    }),
  },
}));

import { runAsBulk, sendEmail } from "./_transport";

const mail = {
  to: "a@example.com",
  subject: "s",
  html: "<p>x</p>",
  unsubscribeUrl: "https://dream.inc/u/1",
};

describe("sendEmail over SMTP", () => {
  beforeEach(() => {
    sent.length = 0;
    failWith = null;
    failTimes = 0;
    process.env.EMAIL_PROVIDER = "smtp";
    process.env.SMTP_USER = "hello@dream.inc";
    process.env.SMTP_PASSWORD = "app-password";
  });
  afterEach(() => {
    delete process.env.EMAIL_PROVIDER;
    delete process.env.SMTP_USER;
    delete process.env.SMTP_PASSWORD;
  });

  test("sends with the unsubscribe headers and returns the message id", async () => {
    const result = await sendEmail(mail);
    expect(result).toMatchObject({
      success: true,
      messageId: "<id@dream.inc>",
      attempts: 1,
    });
    expect(sent[0].headers).toMatchObject({
      "List-Unsubscribe": "<https://dream.inc/u/1>",
      "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
    });
  });

  test("retries a temporary refusal", async () => {
    failWith = { responseCode: 421, response: "421 try later" };
    failTimes = 1;
    const result = await sendEmail(mail);
    expect(result).toMatchObject({ success: true, attempts: 2 });
  });

  test("does not retry a permanent refusal and records why", async () => {
    failWith = {
      responseCode: 550,
      response: "550 5.4.5 Daily user sending limit exceeded",
    };
    failTimes = 5;
    const result = await sendEmail(mail);
    expect(result).toMatchObject({
      success: false,
      attempts: 1,
      errorCode: "provider_daily_limit",
    });
    expect(sent).toHaveLength(1);
  });

  test("a daily limit stops the rest of a bulk run without trying each message", async () => {
    failWith = {
      responseCode: 550,
      response: "550 5.4.5 Daily user sending limit exceeded",
    };
    failTimes = 100;
    const results = await runAsBulk(async () => {
      const out = [];
      for (let i = 0; i < 4; i += 1) out.push(await sendEmail(mail));
      return out;
    });
    // Only the first message reaches the server. The rest answer at once.
    expect(sent).toHaveLength(1);
    expect(results.every((r) => r.errorCode === "provider_daily_limit")).toBe(
      true,
    );
    expect(results.every((r) => r.success === false)).toBe(true);
  });

  test("outside a bulk run, one message hitting the limit does not block the next", async () => {
    failWith = {
      responseCode: 550,
      response: "550 5.4.5 Daily user sending limit exceeded",
    };
    failTimes = 1;
    const first = await sendEmail(mail);
    const second = await sendEmail(mail);
    expect(first.errorCode).toBe("provider_daily_limit");
    expect(second.success).toBe(true);
  });

  test("a refused address comes back as address_rejected", async () => {
    failWith = {
      responseCode: 550,
      response: "550 5.1.1 The email account does not exist",
    };
    failTimes = 1;
    expect(await sendEmail(mail)).toMatchObject({
      success: false,
      errorCode: "address_rejected",
      attempts: 1,
    });
  });
});
