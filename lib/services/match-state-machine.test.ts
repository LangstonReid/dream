import { describe, expect, test } from "vitest";

import { canTransition, MATCH_TRANSITIONS } from "./match-state-machine";

describe("canTransition", () => {
  test("follows the documented lifecycle", () => {
    expect(canTransition("pending", "notified")).toBe(true);
    expect(canTransition("notified", "accepted")).toBe(true);
    expect(canTransition("notified", "declined")).toBe(true);
    expect(canTransition("accepted", "unlocked")).toBe(true);
  });

  test("allows re-notification without changing state", () => {
    expect(canTransition("notified", "notified")).toBe(true);
  });

  test("allows deletion from every live state and nothing from deleted", () => {
    for (const from of Object.keys(MATCH_TRANSITIONS) as Array<
      keyof typeof MATCH_TRANSITIONS
    >) {
      if (from === "deleted") {
        expect(canTransition(from, "deleted")).toBe(false);
        expect(canTransition(from, "pending")).toBe(false);
      } else {
        expect(canTransition(from, "deleted")).toBe(true);
      }
    }
  });

  test("rejects skipping steps and going backwards", () => {
    expect(canTransition("pending", "accepted")).toBe(false);
    expect(canTransition("pending", "unlocked")).toBe(false);
    expect(canTransition("accepted", "notified")).toBe(false);
    expect(canTransition("unlocked", "accepted")).toBe(false);
    expect(canTransition("declined", "accepted")).toBe(false);
  });

  test("rejects unknown states", () => {
    // @ts-expect-error deliberately invalid input
    expect(canTransition("nope", "deleted")).toBe(false);
  });
});
