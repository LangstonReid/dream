import { describe, expect, test } from "vitest";

import {
  clampMaxMatches,
  MAX_MATCHES_PER_PERSON,
  MIN_MATCHES_PER_PERSON,
} from "./match-limits";

describe("an organizer's limit per person", () => {
  test("the SRS bounds are 3 and 7", () => {
    expect(MIN_MATCHES_PER_PERSON).toBe(3);
    expect(MAX_MATCHES_PER_PERSON).toBe(7);
  });

  test("a value in range is used as it is", () => {
    for (const value of [3, 4, 5, 6, 7]) {
      expect(clampMaxMatches(value)).toBe(value);
    }
  });

  test("a value outside the range is brought inside it", () => {
    expect(clampMaxMatches(1)).toBe(3);
    expect(clampMaxMatches(2)).toBe(3);
    expect(clampMaxMatches(8)).toBe(7);
    expect(clampMaxMatches(10)).toBe(7);
  });

  test("missing or invalid means the SRS maximum", () => {
    expect(clampMaxMatches(null)).toBe(7);
    expect(clampMaxMatches(undefined)).toBe(7);
    expect(clampMaxMatches(Number.NaN)).toBe(7);
  });
});
