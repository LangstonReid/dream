import { describe, expect, it } from "vitest";
import { z } from "zod";

// The sign-in page sends `next: null` when there is no redirect target.
// The account routes must accept that, not 400 on it.
const schema = z.object({
  email: z.string().trim().toLowerCase().email(),
  next: z.string().nullish(),
});

describe("account request schemas", () => {
  it("accept a null next", () => {
    expect(
      schema.safeParse({ email: "lmreid@usc.edu", next: null }).success,
    ).toBe(true);
    expect(schema.safeParse({ email: " Maya@Example.com " }).data?.email).toBe(
      "maya@example.com",
    );
  });
});
