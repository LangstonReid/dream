import { afterEach, describe, expect, it, vi } from "vitest";

import {
  dreamSender,
  eventSender,
  organizerSender,
  sanitizeDisplayName,
  sendEmail,
} from "./_transport";

describe("sender display names", () => {
  it("strips characters that could inject a second address", () => {
    expect(sanitizeDisplayName('Evil <a@b.c>, "x"')).toBe("Evil a@b.c x");
    expect(sanitizeDisplayName("line\nbreak")).toBe("line break");
  });

  it("falls back to Dream when the name is empty after cleaning", () => {
    expect(sanitizeDisplayName('<>"')).toBe("Dream");
  });

  it("builds the three voices on the configured address", () => {
    process.env.EMAIL_FROM = "hello@dream.inc";
    process.env.EMAIL_FROM_NAME = "Dream";
    expect(dreamSender()).toBe("Dream <hello@dream.inc>");
    expect(eventSender("Pool Party")).toBe(
      "Dream for Pool Party <hello@dream.inc>",
    );
    expect(organizerSender("Priya Shah")).toBe(
      "Priya Shah via Dream <hello@dream.inc>",
    );
  });
});

describe("sendEmail without a provider key", () => {
  const originalKey = process.env.RESEND_API_KEY;
  afterEach(() => {
    if (originalKey === undefined) delete process.env.RESEND_API_KEY;
    else process.env.RESEND_API_KEY = originalKey;
    vi.restoreAllMocks();
  });

  it("dry-runs in development instead of failing", async () => {
    delete process.env.RESEND_API_KEY;
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    const result = await sendEmail({
      to: "a@example.com",
      subject: "Hi",
      html: "<p>hi</p>",
      unsubscribeUrl: "https://dream.inc/api/email/unsubscribe?u=x",
    });
    expect(result.success).toBe(true);
    expect(result.messageId).toMatch(/^dry-run-/);
    expect(log).toHaveBeenCalledOnce();
    expect(log.mock.calls[0]?.[0]).toContain("unsubscribe=");
  });
});
