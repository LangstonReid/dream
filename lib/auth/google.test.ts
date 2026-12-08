import type { User } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";

import {
  googleDisplayName,
  hasPasswordLogin,
  isVerifiedGoogleUser,
} from "./google";

const user = (over: Partial<User>): User =>
  ({
    id: "u1",
    email: "a@example.com",
    email_confirmed_at: "2026-10-27T00:00:00Z",
    identities: [{ provider: "google" }],
    user_metadata: {},
    ...over,
  }) as User;

describe("isVerifiedGoogleUser", () => {
  it("accepts a confirmed address from a Google identity", () => {
    expect(isVerifiedGoogleUser(user({}))).toBe(true);
  });

  it("rejects an unconfirmed address", () => {
    expect(isVerifiedGoogleUser(user({ email_confirmed_at: undefined }))).toBe(
      false,
    );
  });

  it("rejects an account that never used Google", () => {
    expect(
      isVerifiedGoogleUser(
        user({ identities: [{ provider: "email" }] as never }),
      ),
    ).toBe(false);
  });

  it("rejects a user with no email", () => {
    expect(isVerifiedGoogleUser(user({ email: undefined }))).toBe(false);
  });
});

describe("googleDisplayName", () => {
  it("prefers the full name and trims it", () => {
    expect(
      googleDisplayName(
        user({ user_metadata: { full_name: "  Ada Lovelace " } }),
      ),
    ).toBe("Ada Lovelace");
  });

  it("falls back to name, then null", () => {
    expect(googleDisplayName(user({ user_metadata: { name: "Ada" } }))).toBe(
      "Ada",
    );
    expect(googleDisplayName(user({ user_metadata: {} }))).toBeNull();
  });
});

describe("hasPasswordLogin", () => {
  it("is true for an account that also registered with email", () => {
    expect(
      hasPasswordLogin(
        user({
          identities: [{ provider: "email" }, { provider: "google" }] as never,
        }),
      ),
    ).toBe(true);
  });

  it("is false for a login that only ever used Google", () => {
    expect(hasPasswordLogin(user({}))).toBe(false);
  });
});
