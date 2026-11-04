import { describe, expect, test } from "vitest";

import {
  MAX_SUGGESTED_GIVES,
  SUGGESTED_GIVE_MAX_LENGTH,
  suggestedGivesForEvent,
  suggestedGivesFromEvent,
} from "./suggested-gives";

describe("suggestedGivesFromEvent", () => {
  test("keeps a current category as it is", () => {
    expect(
      suggestedGivesFromEvent([
        { description: "Review your pitch deck", category: "feedback" },
      ]),
    ).toEqual([{ text: "Review your pitch deck", category: "feedback" }]);
  });

  test("maps the older Give categories to the current ones", () => {
    const rows = [
      "mentorship",
      "career",
      "introductions",
      "collaboration",
      "actions",
      "travel",
      "other",
    ].map((category) => ({ description: "An offer", category }));
    expect(suggestedGivesFromEvent(rows).map((g) => g.category)).toEqual(
      ["mentor", "job", "intro", "collab", "help", "help", "advice"].slice(
        0,
        MAX_SUGGESTED_GIVES,
      ),
    );
  });

  test("an unknown category falls back to help", () => {
    expect(
      suggestedGivesFromEvent([{ description: "An offer", category: "zzz" }]),
    ).toEqual([{ text: "An offer", category: "help" }]);
  });

  test("drops empty entries, trims text and caps the list", () => {
    const long = "x".repeat(SUGGESTED_GIVE_MAX_LENGTH + 40);
    const out = suggestedGivesFromEvent([
      { description: "  ", category: "help" },
      { description: "  Spare desk  ", category: "space_tools" },
      { description: long, category: "help" },
      { description: "Third", category: "help" },
      { description: "Fourth", category: "help" },
    ]);
    expect(out).toHaveLength(MAX_SUGGESTED_GIVES);
    expect(out[0].text).toBe("Spare desk");
    expect(out[1].text).toHaveLength(SUGGESTED_GIVE_MAX_LENGTH);
  });

  test("handles a missing or malformed list", () => {
    expect(suggestedGivesFromEvent(null)).toEqual([]);
    expect(suggestedGivesFromEvent([{ category: "help" }])).toEqual([]);
  });
});

describe("suggestedGivesForEvent", () => {
  test("writes the stored shape", () => {
    expect(
      suggestedGivesForEvent([{ text: "Spare desk", category: "space_tools" }]),
    ).toEqual([{ description: "Spare desk", category: "space_tools" }]);
  });
});
