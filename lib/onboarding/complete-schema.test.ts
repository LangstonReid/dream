import { describe, expect, it } from "vitest";

import { entryDetailsSchema, parseComplete } from "./complete-schema";

const entry = {
  description: "I want an intro to a buyer at a regional grocery chain.",
  category: "intro",
  tags: [],
  details: {},
};
const fields = (
  over: Partial<Record<"profile" | "dreams" | "gives", unknown>> = {},
) => ({
  profile: { fullName: "Maya Okafor" },
  dreams: [entry],
  gives: [entry],
  ...over,
});

describe("parseComplete", () => {
  it("accepts the smallest finish: a name, one dream and one give", () => {
    const result = parseComplete(fields());
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.profile.phone).toBeNull();
    expect(result.data.dreams[0].details).toEqual({});
  });

  it("turns blank optional profile fields into null", () => {
    const result = parseComplete(
      fields({
        profile: { fullName: "Maya", linkedin: "  ", city: "", country: null },
      }),
    );
    expect(result.ok && result.data.profile).toMatchObject({
      linkedin: null,
      city: null,
      country: null,
    });
  });

  it("keeps the optional block the Questions tab can switch on", () => {
    const result = parseComplete(
      fields({
        profile: {
          fullName: "Maya",
          linkedin: "https://www.linkedin.com/in/maya",
          instagram: "@maya",
          city: "Lagos",
          country: "ng",
        },
      }),
    );
    expect(result.ok && result.data.profile).toMatchObject({
      linkedin: "https://www.linkedin.com/in/maya",
      instagram: "@maya",
      city: "Lagos",
      country: "NG",
    });
  });

  it("refuses a country that is not a two letter code", () => {
    expect(
      parseComplete(
        fields({ profile: { fullName: "Maya", country: "Nigeria" } }),
      ).ok,
    ).toBe(false);
  });

  it("needs at least one dream and one give, and says which", () => {
    expect(parseComplete(fields({ dreams: [] }))).toEqual({
      ok: false,
      message: "Add at least one dream to finish.",
    });
    expect(parseComplete(fields({ gives: [] }))).toEqual({
      ok: false,
      message: "Add at least one give to finish.",
    });
  });

  it("refuses a sentence that is too short or too long", () => {
    expect(
      parseComplete(fields({ dreams: [{ ...entry, description: "ab" }] })).ok,
    ).toBe(false);
    expect(
      parseComplete(
        fields({ gives: [{ ...entry, description: "x".repeat(601) }] }),
      ).ok,
    ).toBe(false);
  });

  it("stores an unknown category as uncategorised instead of failing", () => {
    const result = parseComplete(
      fields({ dreams: [{ ...entry, category: "Customers!" }] }),
    );
    expect(result.ok && result.data.dreams[0].category).toBeNull();
  });

  it("caps how many entries one side can carry", () => {
    const many = Array.from({ length: 11 }, () => entry);
    expect(parseComplete(fields({ dreams: many })).ok).toBe(false);
    expect(parseComplete(fields({ dreams: many.slice(0, 10) })).ok).toBe(true);
  });

  it("reports a missing name as a details problem", () => {
    expect(parseComplete(fields({ profile: { fullName: " " } }))).toEqual({
      ok: false,
      message: "Check your details and try again.",
    });
  });
});

describe("entryDetailsSchema", () => {
  it("accepts what the composer produces", () => {
    const parsed = entryDetailsSchema.safeParse({
      templateId: "customers.default",
      templateVersion: "3",
      subTemplate: null,
      slots: { what: "pilot customers", who: "grocery buyers" },
      doneWhen: "I have two signed pilots",
      byWhen: "3_months",
      enteredAsCustom: false,
      classifierConfidence: 0.82,
    });
    expect(parsed.success).toBe(true);
  });

  it("rejects fields it does not know, so the column cannot fill with anything", () => {
    expect(entryDetailsSchema.safeParse({ surprise: "x" }).success).toBe(false);
  });

  it("bounds slot values", () => {
    expect(
      entryDetailsSchema.safeParse({ slots: { what: "x".repeat(201) } })
        .success,
    ).toBe(false);
  });
});
