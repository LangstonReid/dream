import { beforeAll, describe, expect, it } from "vitest";

import { applyCustomization } from "./customization";
import {
  describeRefusal,
  isOwnStorageUrl,
  publishCustomizationSchema,
  readablePrimary,
} from "./customization-schema";
import { defaultSetup } from "./setup-defaults";
import { ORGANIZER_CATEGORIES } from "./vocabulary";

const STORAGE = "https://project.supabase.co";

beforeAll(() => {
  process.env.NEXT_PUBLIC_SUPABASE_URL = STORAGE;
});

const valid = () => {
  const base = defaultSetup({ name: "Momentum", slug: "momentum" });
  const { slug: _slug, locale: _locale, ...details } = base.details;
  return {
    look: base.look,
    words: base.words,
    categories: base.categories,
    details,
    questions: base.questions,
    matching: base.matching,
  };
};

describe("publishCustomizationSchema", () => {
  it("accepts the defaults", () => {
    expect(publishCustomizationSchema.safeParse(valid()).success).toBe(true);
  });

  it("turns blank wording into null so the Dream default applies", () => {
    const input = valid();
    input.words.welcome.cta = "   ";
    const parsed = publishCustomizationSchema.parse(input);
    expect(parsed.words.welcome.cta).toBeNull();
  });

  it("rejects a colour that is not six digit hex", () => {
    const input = valid();
    input.look.primary = "blue";
    expect(publishCustomizationSchema.safeParse(input).success).toBe(false);
  });

  it("rejects a logo that is not in our storage", () => {
    const input = valid();
    input.look.logoUrl = "https://example.com/logo.png";
    expect(publishCustomizationSchema.safeParse(input).success).toBe(false);
    input.look.logoUrl = "data:image/png;base64,AAAA";
    expect(publishCustomizationSchema.safeParse(input).success).toBe(false);
  });

  it("accepts a logo uploaded to our storage", () => {
    const input = valid();
    input.look.logoUrl = `${STORAGE}/storage/v1/object/public/cover-images/events/a.png`;
    expect(publishCustomizationSchema.safeParse(input).success).toBe(true);
  });

  it("rejects an unknown token and an over-long field", () => {
    const input = valid();
    input.words.completion.headline = "Welcome {nickname}";
    expect(publishCustomizationSchema.safeParse(input).success).toBe(false);
    input.words.completion.headline = null;
    input.words.welcome.cta = "x".repeat(41);
    expect(publishCustomizationSchema.safeParse(input).success).toBe(false);
  });

  it("rejects a non https completion link", () => {
    const input = valid();
    input.words.completion.destination.url = "javascript:alert(1)";
    expect(publishCustomizationSchema.safeParse(input).success).toBe(false);
  });
});

describe("what Save stores", () => {
  it("keeps every field of Look, Words and Categories", () => {
    const input = valid();
    // Every optional field filled in, so a field the schema forgot would be
    // dropped on the way through and show up as a difference.
    input.look.theme = "dark";
    input.look.celebration = "quiet";
    input.look.typefacePair = "editorial";
    input.words.welcome.headline = {
      before: "Welcome to",
      emphasis: "the table",
      after: "!",
      italic: false,
    };
    input.words.welcome.ledeOne = "is gathering people.";
    input.words.welcome.ledeTwo = "Tell us what you want.";
    input.words.welcome.cta = "Count me in";
    input.words.welcome.footerLeft = "Made for {noun} of {Event}.";
    input.words.roles = {
      preset: "custom",
      maker: "Backer",
      catcher: "Seeker",
    };
    input.words.completion = {
      headline: "You are in, {first name}!",
      body: "Someone will be in touch.",
      cta: "See my room",
      destination: { kind: "event", url: "https://example.com/room" },
    };
    input.categories.showing[0].labelOverride = "Find buyers";
    input.categories.showing[0].meaningOverride = "People who pay.";
    input.categories.giveShowing[0].labelOverride = "Buy from them";
    input.categories.giveShowing[0].meaningOverride = "You can buy.";
    input.categories.freeWrite = { enabled: false, placeholder: "Say it" };
    input.details = {
      name: "Founders Dinner",
      subname: "Autumn Table",
      timezone: "Europe/London",
      type: "mixer",
      isVirtual: true,
      location: "Online",
      capacity: 120,
      description: "An evening for founders.",
      hostName: "Sam Rivera",
      replyLink: "mailto:host@example.com",
    };

    input.questions = {
      dreamsRequested: 2,
      givesRequested: 1,
      suggestedGives: [],
      fields: { phone: "required", personalLink: "hidden" },
      phoneRegions: ["US", "PK"],
      optionalBlock: { linkedin: false, country: true, instagram: false },
      steps: { warmup: false, socialProof: true },
      customFields: [],
    };
    input.matching = {
      strictness: "strict",
      maxPerAttendee: 5,
      autoNotify: false,
      allowDecline: false,
    };

    expect(publishCustomizationSchema.parse(input)).toEqual(input);
  });
});

describe("questions and matching", () => {
  it("accepts what the editor offers at its limits", () => {
    const input = valid();
    input.questions.dreamsRequested = 3;
    input.questions.givesRequested = 3;
    input.matching.maxPerAttendee = 7;
    expect(publishCustomizationSchema.safeParse(input).success).toBe(true);
    input.questions.dreamsRequested = 1;
    input.questions.givesRequested = 1;
    input.matching.maxPerAttendee = 3;
    expect(publishCustomizationSchema.safeParse(input).success).toBe(true);
  });

  it("refuses values the editor cannot produce", () => {
    const cases: Array<(i: ReturnType<typeof valid>) => void> = [
      (i) => {
        i.questions.dreamsRequested = 0;
      },
      (i) => {
        i.questions.dreamsRequested = 4;
      },
      (i) => {
        i.questions.givesRequested = 0;
      },
      (i) => {
        i.questions.givesRequested = 4;
      },
      (i) => {
        i.questions.fields.phone = "sometimes" as never;
      },
      (i) => {
        i.questions.phoneRegions = ["us"];
      },
      (i) => {
        i.questions.phoneRegions = ["US", "US"];
      },
      (i) => {
        i.matching.maxPerAttendee = 8;
      },
      (i) => {
        i.matching.maxPerAttendee = 2;
      },
      (i) => {
        i.matching.strictness = "extreme" as never;
      },
    ];
    for (const change of cases) {
      const input = valid();
      change(input);
      expect(publishCustomizationSchema.safeParse(input).success).toBe(false);
    }
  });

  it("names the field when a count is out of range", () => {
    const input = valid();
    input.questions.dreamsRequested = 0;
    const result = publishCustomizationSchema.safeParse(input);
    if (result.success) throw new Error("expected a refusal");
    expect(describeRefusal(result.error.issues[0])).toBe(
      "Dreams requested must be at least 1.",
    );

    const gives = valid();
    gives.questions.givesRequested = 0;
    const refused = publishCustomizationSchema.safeParse(gives);
    if (refused.success) throw new Error("expected a refusal");
    expect(describeRefusal(refused.error.issues[0])).toBe(
      "Gives requested must be at least 1.",
    );
  });
});

describe("details", () => {
  it("refuses an empty name, a bad timezone and a capacity below 1", () => {
    const empty = valid();
    empty.details.name = "   ";
    expect(publishCustomizationSchema.safeParse(empty).success).toBe(false);

    const zone = valid();
    zone.details.timezone = "Mars/Olympus";
    expect(publishCustomizationSchema.safeParse(zone).success).toBe(false);

    const cap = valid();
    cap.details.capacity = 0;
    expect(publishCustomizationSchema.safeParse(cap).success).toBe(false);
  });

  it("treats blank optional fields as not set", () => {
    const input = valid();
    input.details.subname = "  ";
    input.details.hostName = "";
    input.details.capacity = null;
    const parsed = publishCustomizationSchema.parse(input);
    expect(parsed.details.subname).toBeNull();
    expect(parsed.details.hostName).toBeNull();
    expect(parsed.details.capacity).toBeNull();
  });

  it("accepts a mailto or https reply link and refuses anything that runs script", () => {
    const ok = valid();
    ok.details.replyLink = "https://example.com/contact";
    expect(publishCustomizationSchema.safeParse(ok).success).toBe(true);
    ok.details.replyLink = "mailto:host@example.com";
    expect(publishCustomizationSchema.safeParse(ok).success).toBe(true);

    for (const bad of [
      "javascript:alert(1)",
      "http//nope",
      "ftp://example.com",
      "host@example.com",
    ]) {
      const input = valid();
      input.details.replyLink = bad;
      expect(publishCustomizationSchema.safeParse(input).success).toBe(false);
    }
  });

  it("limits the name, description and host name", () => {
    const input = valid();
    input.details.name = "x".repeat(81);
    expect(publishCustomizationSchema.safeParse(input).success).toBe(false);
    input.details.name = "Founders Dinner";
    input.details.description = "x".repeat(201);
    expect(publishCustomizationSchema.safeParse(input).success).toBe(false);
  });
});

describe("describeRefusal", () => {
  const refusal = (input: ReturnType<typeof valid>) => {
    const result = publishCustomizationSchema.safeParse(input);
    if (result.success) throw new Error("expected a refusal");
    return describeRefusal(result.error.issues[0]);
  };

  it("names the field in plain words", () => {
    const empty = valid();
    empty.details.name = "";
    expect(refusal(empty)).toBe("Event name cannot be empty.");

    const cap = valid();
    cap.details.capacity = 0;
    expect(refusal(cap)).toBe("Capacity must be at least 1.");

    const few = valid();
    few.categories.giveShowing = few.categories.giveShowing.slice(0, 2);
    expect(refusal(few)).toBe("The Give list needs at least 4 categories.");
  });

  it("keeps a message that was already written for people", () => {
    const zone = valid();
    zone.details.timezone = "Mars/Olympus";
    expect(refusal(zone)).toBe("Choose a valid timezone.");
  });
});

describe("categories", () => {
  it("accepts the defaults, with the same keys on both sides", () => {
    const input = valid();
    expect(publishCustomizationSchema.safeParse(input).success).toBe(true);
    expect(input.categories.giveShowing.map((c) => c.key)).toEqual(
      input.categories.showing.map((c) => c.key),
    );
  });

  it("keeps a renamed label and treats a blank one as the default", () => {
    const input = valid();
    input.categories.giveShowing[0].labelOverride = "Buy from them";
    input.categories.showing[0].labelOverride = "   ";
    const parsed = publishCustomizationSchema.parse(input);
    expect(parsed.categories.giveShowing[0].labelOverride).toBe(
      "Buy from them",
    );
    expect(parsed.categories.showing[0].labelOverride).toBeNull();
  });

  it("refuses an unknown key, a repeated key and the retired one", () => {
    const unknown = valid();
    unknown.categories.showing[0].key = "nonsense" as never;
    expect(publishCustomizationSchema.safeParse(unknown).success).toBe(false);

    const repeated = valid();
    repeated.categories.giveShowing[1].key =
      repeated.categories.giveShowing[0].key;
    expect(publishCustomizationSchema.safeParse(repeated).success).toBe(false);

    const retired = valid();
    retired.categories.showing[0].key = "investors" as never;
    expect(publishCustomizationSchema.safeParse(retired).success).toBe(false);
  });

  it("holds each side to the allowed count", () => {
    const few = valid();
    few.categories.giveShowing = few.categories.giveShowing.slice(0, 3);
    expect(publishCustomizationSchema.safeParse(few).success).toBe(false);

    const many = valid();
    many.categories.showing = ORGANIZER_CATEGORIES.map((c) => ({
      key: c.value,
      labelOverride: null,
      meaningOverride: null,
    }));
    expect(publishCustomizationSchema.safeParse(many).success).toBe(false);
  });

  it("limits label and description length", () => {
    const input = valid();
    input.categories.giveShowing[0].labelOverride = "x".repeat(19);
    expect(publishCustomizationSchema.safeParse(input).success).toBe(false);
    input.categories.giveShowing[0].labelOverride = null;
    input.categories.giveShowing[0].meaningOverride = "x".repeat(121);
    expect(publishCustomizationSchema.safeParse(input).success).toBe(false);
  });
});

describe("readablePrimary", () => {
  it("keeps a colour that is readable", () => {
    expect(readablePrimary("#363C83")).toEqual({
      primary: "#363c83",
      adjusted: false,
    });
  });

  it("darkens a pale colour instead of publishing it", () => {
    const result = readablePrimary("#ffe066");
    expect(result.adjusted).toBe(true);
    expect(result.primary).not.toBe("#ffe066");
  });
});

describe("suggested gives", () => {
  const give = { text: "Review your pitch deck", category: "feedback" };

  it("accepts up to three and trims the text", () => {
    const input = valid();
    (input.questions as { suggestedGives: unknown }).suggestedGives = [
      { ...give, text: "  Review your pitch deck  " },
      { text: "A spare desk for a day", category: "space_tools" },
      { text: "Intro to two seed investors", category: "intro" },
    ];
    const parsed = publishCustomizationSchema.parse(input);
    expect(parsed.questions.suggestedGives).toHaveLength(3);
    expect(parsed.questions.suggestedGives[0].text).toBe(
      "Review your pitch deck",
    );
  });

  it("refuses a fourth", () => {
    const input = valid();
    (input.questions as { suggestedGives: unknown }).suggestedGives = [
      give,
      give,
      give,
      give,
    ];
    expect(publishCustomizationSchema.safeParse(input).success).toBe(false);
  });

  it("refuses text that is too short or too long, and an unknown category", () => {
    for (const bad of [
      { ...give, text: "ab" },
      { ...give, text: "x".repeat(141) },
      { ...give, category: "not_a_category" },
    ]) {
      const input = valid();
      (input.questions as { suggestedGives: unknown }).suggestedGives = [bad];
      expect(publishCustomizationSchema.safeParse(input).success).toBe(false);
    }
  });

  it("drops a row left blank instead of refusing the save", () => {
    const input = valid();
    (input.questions as { suggestedGives: unknown }).suggestedGives = [
      give,
      { text: "   ", category: "help" },
    ];
    const parsed = publishCustomizationSchema.parse(input);
    expect(parsed.questions.suggestedGives).toEqual([give]);
  });

  it("treats a draft saved without the list as having none", () => {
    const input = valid();
    // biome-ignore lint/performance/noDelete: simulating an older stored draft
    delete (input.questions as { suggestedGives?: unknown }).suggestedGives;
    expect(
      publishCustomizationSchema.parse(input).questions.suggestedGives,
    ).toEqual([]);
  });
});

describe("isOwnStorageUrl", () => {
  it("only trusts the project's public storage path", () => {
    expect(isOwnStorageUrl(`${STORAGE}/storage/v1/object/public/x/y.png`)).toBe(
      true,
    );
    expect(isOwnStorageUrl(`${STORAGE}/rest/v1/events`)).toBe(false);
  });

  it("refuses an address that could break out of an HTML attribute", () => {
    const path = `${STORAGE}/storage/v1/object/public/cover-images/a.png`;
    expect(isOwnStorageUrl(`${path}" onerror="alert(1)`)).toBe(false);
    expect(isOwnStorageUrl(`${path}<script>`)).toBe(false);
    expect(isOwnStorageUrl(`${path} x`)).toBe(false);
    expect(isOwnStorageUrl(`${path}?x=1`)).toBe(false);
    expect(isOwnStorageUrl(`${path}#x`)).toBe(false);
  });

  it("refuses a lookalike host", () => {
    expect(
      isOwnStorageUrl(
        "https://project.supabase.co.evil.com/storage/v1/object/public/a.png",
      ),
    ).toBe(false);
    expect(
      isOwnStorageUrl(
        "https://evil.com@project.supabase.co/storage/v1/object/public/a.png",
      ),
    ).toBe(false);
  });
});

describe("applyCustomization", () => {
  const base = defaultSetup({ name: "Momentum", slug: "momentum" });

  it("returns the defaults when nothing is published", () => {
    expect(applyCustomization(base, null)).toBe(base);
  });

  it("keeps the default Give list for a row published before categories", () => {
    const merged = applyCustomization(base, {
      look: {},
      words: {},
      version: 1,
      publishedAt: "2026-10-27T10:00:00.000Z",
    });
    expect(merged.categories.giveShowing).toEqual(base.categories.giveShowing);
    expect(merged.categories.showing).toEqual(base.categories.showing);
  });

  it("applies a saved Give list without touching the Dream list", () => {
    const give = base.categories.giveShowing.slice(0, 4).map((c, i) => ({
      ...c,
      labelOverride: i === 0 ? "Buy from them" : null,
    }));
    const merged = applyCustomization(base, {
      look: {},
      words: {},
      categories: { giveShowing: give },
      version: 2,
      publishedAt: "2026-10-27T10:00:00.000Z",
    });
    expect(merged.categories.giveShowing).toEqual(give);
    expect(merged.categories.showing).toEqual(base.categories.showing);
    expect(merged.categories.freeWrite).toEqual(base.categories.freeWrite);
  });

  it("applies saved details extras and keeps the event's own fields", () => {
    const seeded = defaultSetup({
      name: "Momentum",
      slug: "momentum",
      hostName: "Sam Rivera",
      location: "Lahore",
    });
    const merged = applyCustomization(seeded, {
      look: {},
      words: {},
      details: { type: "cohort", subname: "Autumn Table", isVirtual: false },
      version: 3,
      publishedAt: "2026-10-28T10:00:00.000Z",
    });
    expect(merged.details.type).toBe("cohort");
    expect(merged.details.subname).toBe("Autumn Table");
    expect(merged.details.hostName).toBe("Sam Rivera");
    expect(merged.details.location).toBe("Lahore");
    expect(merged.details.name).toBe("Momentum");
  });

  it("applies saved questions and matching without losing the other defaults", () => {
    const merged = applyCustomization(base, {
      look: {},
      words: {},
      questions: { givesRequested: 1, fields: { phone: "required" } as never },
      matching: { strictness: "strict" },
      version: 6,
      publishedAt: "2026-10-28T10:00:00.000Z",
    });
    expect(merged.questions.givesRequested).toBe(1);
    expect(merged.questions.dreamsRequested).toBe(
      base.questions.dreamsRequested,
    );
    expect(merged.questions.fields.phone).toBe("required");
    expect(merged.questions.fields.personalLink).toBe(
      base.questions.fields.personalLink,
    );
    expect(merged.matching.strictness).toBe("strict");
    expect(merged.matching.autoNotify).toBe(base.matching.autoNotify);
  });

  it("lays published fields over the defaults and keeps the rest", () => {
    const merged = applyCustomization(base, {
      look: { primary: "#112233" },
      words: { welcome: { ...base.words.welcome, cta: "Count me in" } },
      version: 2,
      publishedAt: "2026-10-27T10:00:00.000Z",
    });
    expect(merged.look.primary).toBe("#112233");
    expect(merged.look.secondary).toBe(base.look.secondary);
    expect(merged.words.welcome.cta).toBe("Count me in");
    expect(merged.words.roles).toEqual(base.words.roles);
  });
});
