import { describe, expect, it } from "vitest";

import { isSuppressedFor } from "./match-emails.service";

const verified = {
  email_opt_out_at: null,
  email_bounced_at: null,
  email_verified: true,
};
const pending = { ...verified, email_verified: false };

describe("isSuppressedFor", () => {
  it("sends the sign-in link to an unverified address", () => {
    expect(isSuppressedFor(pending, "account_signin")).toBe(false);
    expect(isSuppressedFor(pending, "account_setpassword")).toBe(false);
  });

  it("holds every other email for an unverified address", () => {
    expect(isSuppressedFor(pending, "dashboard_ready")).toBe(true);
    expect(isSuppressedFor(pending, "match_notification")).toBe(true);
  });

  it("sends to a verified address", () => {
    expect(isSuppressedFor(verified, "dashboard_ready")).toBe(false);
  });

  it("never sends to a hard bounce, not even the sign-in link", () => {
    expect(
      isSuppressedFor(
        { ...verified, email_bounced_at: "2026-10-01" },
        "account_signin",
      ),
    ).toBe(true);
  });

  it("honours opt-out for lifecycle emails only", () => {
    const optedOut = { ...verified, email_opt_out_at: "2026-10-01" };
    expect(isSuppressedFor(optedOut, "match_notification")).toBe(true);
    expect(isSuppressedFor(optedOut, "account_signin")).toBe(false);
  });
});
