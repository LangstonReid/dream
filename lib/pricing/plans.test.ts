import { describe, expect, test } from "vitest";

import { BANDS, bandFloor, bandFor, largestBand, type PlanId } from "./plans";

describe("pricing bands", () => {
  for (const plan of ["event", "community"] as PlanId[]) {
    test(`${plan}: bigger rooms never pay less, and pay less per person`, () => {
      const bands = BANDS[plan];
      for (let i = 1; i < bands.length; i += 1) {
        expect(bands[i].upTo).toBeGreaterThan(bands[i - 1].upTo);
        expect(bands[i].price).toBeGreaterThan(bands[i - 1].price);
        expect(bands[i].price / bands[i].upTo).toBeLessThan(
          bands[i - 1].price / bands[i - 1].upTo,
        );
      }
    });

    test(`${plan}: every size up to the largest band has a price`, () => {
      for (let people = 1; people <= largestBand(plan); people += 7)
        expect(bandFor(plan, people)).not.toBeNull();
      expect(bandFor(plan, largestBand(plan) + 1)).toBeNull();
    });
  }

  test("band edges", () => {
    expect(bandFor("event", 50)?.price).toBe(2500);
    expect(bandFor("event", 51)?.price).toBe(5000);
    const second = BANDS.event[1];
    expect(bandFloor("event", second)).toBe(51);
    expect(bandFloor("event", BANDS.event[0])).toBe(1);
  });
});
