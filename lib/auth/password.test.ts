import { describe, expect, it } from "vitest";

import { generatePassword, validatePassword } from "./password";

describe("validatePassword", () => {
  it("rejects short, common, and email-derived passwords", () => {
    expect(validatePassword("short", "a@b.co")).toEqual({
      ok: false,
      reason: "short",
    });
    expect(validatePassword("password123", "a@b.co")).toEqual({
      ok: false,
      reason: "common",
    });
    expect(validatePassword("maya.chen2026", "maya.chen@x.com")).toEqual({
      ok: false,
      reason: "email",
    });
  });

  it("grades acceptable passwords", () => {
    expect(validatePassword("harborquiet", "a@b.co")).toMatchObject({
      ok: true,
    });
    expect(validatePassword("harbor-quiet-lantern", "a@b.co")).toEqual({
      ok: true,
      strength: "strong",
    });
  });
});

describe("generatePassword", () => {
  it("makes three distinct hyphenated words that pass validation", () => {
    const pw = generatePassword();
    const parts = pw.split("-");
    expect(parts).toHaveLength(3);
    expect(new Set(parts).size).toBe(3);
    expect(validatePassword(pw, "a@b.co")).toMatchObject({ ok: true });
  });
});
