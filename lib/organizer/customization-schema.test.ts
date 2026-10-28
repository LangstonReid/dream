import { beforeAll, describe, expect, it } from "vitest";

import { applyCustomization } from "./customization";
import {
  isOwnStorageUrl,
  publishCustomizationSchema,
  readablePrimary,
} from "./customization-schema";
import { defaultSetup } from "./setup-defaults";

const STORAGE = "https://project.supabase.co";

beforeAll(() => {
  process.env.NEXT_PUBLIC_SUPABASE_URL = STORAGE;
});

const valid = () => {
  const base = defaultSetup({ name: "Momentum", slug: "momentum" });
  return { look: base.look, words: base.words };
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
