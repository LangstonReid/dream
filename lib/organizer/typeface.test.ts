import { describe, expect, it } from "vitest";

import { TYPEFACE_PAIRS, typefaceFor } from "./setup-defaults";

/** The font tokens `app/layout.tsx` loads. A pair may name only these. */
const LOADED = new Set(["--font-antic-didone", "--font-open-sans"]);

describe("TYPEFACE_PAIRS", () => {
  it("only references fonts the app loads", () => {
    for (const pair of TYPEFACE_PAIRS) {
      for (const stack of [pair.display, pair.body]) {
        for (const [, name] of stack.matchAll(/var\((--[a-z-]+)/g)) {
          expect(LOADED.has(name), `${pair.id} uses ${name}`).toBe(true);
        }
      }
    }
  });

  it("never refers to the variables a scope overrides, which would loop", () => {
    for (const pair of TYPEFACE_PAIRS) {
      for (const stack of [pair.display, pair.body]) {
        expect(stack).not.toMatch(/--font-(heading|display|sans|body)\b/);
      }
    }
  });

  it("has a unique id per pair and ends every stack with a generic family", () => {
    expect(new Set(TYPEFACE_PAIRS.map((p) => p.id)).size).toBe(
      TYPEFACE_PAIRS.length,
    );
    for (const pair of TYPEFACE_PAIRS) {
      for (const stack of [pair.display, pair.body]) {
        expect(stack).toMatch(/(serif|sans-serif)$/);
      }
    }
  });
});

describe("typefaceFor", () => {
  it("finds a saved pair", () => {
    expect(typefaceFor("editorial").id).toBe("editorial");
  });

  it("falls back to the first pair for an id it does not know", () => {
    expect(typefaceFor("comic-sans").id).toBe(TYPEFACE_PAIRS[0].id);
  });
});
