import { describe, expect, it } from "vitest";

import {
  PROFILE_LIMITS,
  passwordChangeSchema,
  profilePhotoPrefix,
  profileUpdateSchema,
} from "./profile-schema";

const USER = "11111111-1111-1111-1111-111111111111";
const parse = (body: unknown) => profileUpdateSchema(USER).safeParse(body);
const base = { name: "Maya Okonkwo" };

describe("profileUpdateSchema", () => {
  it("accepts the required fields alone", () => {
    expect(parse(base).success).toBe(true);
  });

  it("requires a name", () => {
    expect(parse({ ...base, name: "  " }).success).toBe(false);
  });

  it("does not let an organizer set their organization", () => {
    expect(parse({ ...base, organizationName: "Anything" }).success).toBe(
      false,
    );
  });

  it("enforces the length limits", () => {
    const long = (n: number) => "a".repeat(n + 1);
    expect(parse({ ...base, name: long(PROFILE_LIMITS.name) }).success).toBe(
      false,
    );
    expect(parse({ ...base, bio: long(PROFILE_LIMITS.bio) }).success).toBe(
      false,
    );
    expect(
      parse({ ...base, hostName: long(PROFILE_LIMITS.hostName) }).success,
    ).toBe(false);
    expect(
      parse({ ...base, bio: "a".repeat(PROFILE_LIMITS.bio) }).success,
    ).toBe(true);
  });

  it("turns a cleared optional field into null", () => {
    const result = parse({ ...base, bio: "   ", hostName: "" });
    expect(result.success && result.data.bio).toBeNull();
    expect(result.success && result.data.hostName).toBeNull();
  });

  it("leaves a field that was not sent alone", () => {
    const result = parse(base);
    expect(result.success && result.data.photoUrl).toBeUndefined();
  });

  it("checks the contact email and phone", () => {
    expect(parse({ ...base, contactEmail: "not an email" }).success).toBe(
      false,
    );
    expect(parse({ ...base, contactEmail: "maya@dreamdemo.co" }).success).toBe(
      true,
    );
    expect(parse({ ...base, contactPhone: "abc" }).success).toBe(false);
    expect(parse({ ...base, contactPhone: "+1 (415) 555-0100" }).success).toBe(
      true,
    );
  });

  it("only accepts web links, and adds https to a bare domain", () => {
    expect(
      parse({ ...base, personalLink: "javascript:alert(1)" }).success,
    ).toBe(false);
    const ok = parse({ ...base, personalLink: "dreamdemo.co" });
    expect(ok.success && ok.data.personalLink).toBe("https://dreamdemo.co/");
  });

  it("only accepts a photo stored for this organizer", () => {
    const mine = `${profilePhotoPrefix(USER)}abc.png`;
    const theirs = `${profilePhotoPrefix("someone-else")}abc.png`;
    expect(parse({ ...base, photoUrl: mine }).success).toBe(true);
    expect(parse({ ...base, photoUrl: theirs }).success).toBe(false);
    expect(
      parse({ ...base, photoUrl: "https://evil.example/photo.png" }).success,
    ).toBe(false);
  });

  it("refuses fields it does not know, such as a role", () => {
    expect(parse({ ...base, userRole: "super_admin" }).success).toBe(false);
  });
});

describe("passwordChangeSchema", () => {
  it("needs both passwords", () => {
    expect(
      passwordChangeSchema.safeParse({ currentPassword: "a", newPassword: "" })
        .success,
    ).toBe(false);
    expect(
      passwordChangeSchema.safeParse({ currentPassword: "a", newPassword: "b" })
        .success,
    ).toBe(true);
  });
});
