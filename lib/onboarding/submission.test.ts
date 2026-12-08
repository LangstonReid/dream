import { describe, expect, it } from "vitest";
import { defaultSetup } from "@/lib/organizer/setup-defaults";
import { buildOnboardingConfig } from "./event-config";
import { buildProfile, serializeEntry } from "./submission";
import { customTemplate, resolveTemplate } from "./templates";
import { emptyDraft } from "./types";

const config = buildOnboardingConfig(defaultSetup({ name: "x", slug: "x" }));
const identity = {
  firstName: "Maya",
  lastName: "Okafor",
  phoneInput: "(415) 555-2671",
  personalLink: "linkedin.com/in/maya",
  linkedin: "linkedin.com/in/maya",
  instagram: "@maya",
  city: " Lagos ",
  country: "NG",
};

describe("serializeEntry", () => {
  it("keeps a free-written sentence exactly as typed", () => {
    const template = customTemplate("dream");
    const entry = {
      ...emptyDraft("dream"),
      category: "intro" as const,
      enteredAsCustom: true,
      freeText: "  I want to finally get my film made this year  ",
      doneWhen: "A finished cut",
      byWhen: "this_year" as const,
    };
    const out = serializeEntry("dream", entry, template);
    expect(out.description).toBe(
      "I want to finally get my film made this year",
    );
    expect(out.category).toBe("intro");
    expect(out.details).toMatchObject({
      enteredAsCustom: true,
      doneWhen: "A finished cut",
      byWhen: "this_year",
      proof: null,
      capacity: null,
    });
  });

  it("builds a sentence from the template and stores the slots behind it", () => {
    const template = resolveTemplate("give", "intro", null);
    const entry = {
      ...emptyDraft("give"),
      category: "intro" as const,
      templateId: template.id,
      slots: { ...template.exampleSlots },
    };
    const out = serializeEntry("give", entry, template);
    expect(out.description.length).toBeGreaterThan(10);
    expect(out.details.slots).toEqual(template.exampleSlots);
    expect(out.details.doneWhen).toBeNull();
    expect(out.details.byWhen).toBeNull();
  });

  it("bounds the tags", () => {
    const template = customTemplate("give");
    const entry = {
      ...emptyDraft("give"),
      enteredAsCustom: true,
      freeText: "I can lend a garage",
      domainTags: Array.from(
        { length: 14 },
        (_, i) => `${i} ${"x".repeat(60)}`,
      ),
    };
    const out = serializeEntry("give", entry, template);
    expect(out.tags).toHaveLength(10);
    expect(out.tags.every((tag) => tag.length <= 40)).toBe(true);
  });
});

describe("buildProfile", () => {
  it("sends everything the event asked for", () => {
    expect(buildProfile(identity, config, "+14155552671")).toEqual({
      fullName: "Maya Okafor",
      phone: "+14155552671",
      personalLink: "https://linkedin.com/in/maya",
      linkedin: "https://linkedin.com/in/maya",
      instagram: "@maya",
      city: "Lagos",
      country: "NG",
    });
  });

  it("drops what the organizer hid or switched off, whatever was typed", () => {
    const off = {
      phone: "hidden" as const,
      personalLink: "hidden" as const,
      optional: { linkedin: false, country: false, instagram: false },
    };
    expect(buildProfile(identity, off, "+14155552671")).toEqual({
      fullName: "Maya Okafor",
      phone: null,
      personalLink: null,
      linkedin: null,
      instagram: null,
      city: null,
      country: null,
    });
  });

  it("sends nothing for blank optional fields", () => {
    const blank = {
      ...identity,
      instagram: "",
      linkedin: "",
      city: "",
      country: "",
      personalLink: "",
    };
    const profile = buildProfile(blank, config, null);
    expect(profile).toMatchObject({
      phone: null,
      personalLink: null,
      linkedin: null,
      instagram: null,
      city: null,
      country: null,
    });
  });
});
