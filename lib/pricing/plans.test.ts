import { describe, expect, test } from "vitest";

import {
  BANDS,
  bandFloor,
  bandFor,
  contactForPlan,
  largestBand,
  type PlanId,
  SIZE_LABELS,
  staffTimeSaved,
} from "./plans";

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
    expect(bandFor("event", 50)?.price).toBe(250);
    expect(bandFor("event", 51)?.price).toBe(720);
    expect(bandFor("community", 150)?.price).toBe(210);
    const second = BANDS.event[1];
    expect(bandFloor("event", second)).toBe(51);
    expect(bandFloor("event", BANDS.event[0])).toBe(1);
  });

  test("both plans share the same sizes, so the contact form has one list", () => {
    expect(BANDS.event.map((b) => b.upTo)).toEqual(
      BANDS.community.map((b) => b.upTo),
    );
    expect(SIZE_LABELS).toEqual([
      "Up to 50",
      "51 to 150",
      "151 to 500",
      "501 to 1,500",
      "1,501 to 5,000",
      "Over 5,000",
    ]);
  });

  test("staff time saved matches the published table", () => {
    expect(staffTimeSaved("community", 50)).toBe(600);
    expect(staffTimeSaved("community", 5000)).toBe(60000);
    expect(staffTimeSaved("event", 500)).toBe(9000);
  });

  test("every price is below the staff time it replaces", () => {
    for (const plan of ["event", "community"] as PlanId[])
      for (const b of BANDS[plan])
        expect(b.price).toBeLessThan(staffTimeSaved(plan, b.upTo));
  });

  test("plan links open the contact form on the right size", () => {
    expect(contactForPlan("event", BANDS.event[2])).toBe(
      "/contact?topic=sales&plan=event&size=151+to+500",
    );
  });
});

test("the contact form offers exactly the pricing sizes", async () => {
  const { CONTACT_SIZES } = await import("@/lib/copy/contact");
  expect([...CONTACT_SIZES]).toEqual(SIZE_LABELS);
});
