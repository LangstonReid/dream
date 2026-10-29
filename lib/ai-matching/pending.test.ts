import { describe, expect, it } from "vitest";

import { withoutPending } from "./pending";

const rows = [
  { id: "d1", attendee_id: "a1" },
  { id: "d2", attendee_id: "a2" },
  { id: "d3", attendee_id: null },
];

describe("withoutPending", () => {
  it("drops rows that belong to a pending attendee", () => {
    expect(withoutPending(rows, new Set(["a2"])).map((r) => r.id)).toEqual([
      "d1",
      "d3",
    ]);
  });

  it("returns the same rows when nobody is pending", () => {
    expect(withoutPending(rows, new Set())).toBe(rows);
  });

  it("keeps rows with no attendee", () => {
    expect(
      withoutPending(rows, new Set(["a1", "a2"])).map((r) => r.id),
    ).toEqual(["d3"]);
  });
});
