import { describe, expect, it } from "vitest";

import { eventTitle } from "./event-title";

describe("eventTitle", () => {
  it("puts the sub-name after a middle dot", () => {
    expect(eventTitle("Founders dinner", "Autumn table")).toBe(
      "Founders dinner · Autumn table",
    );
  });

  it("leaves the name alone when there is no sub-name", () => {
    expect(eventTitle("Founders dinner")).toBe("Founders dinner");
    expect(eventTitle("Founders dinner", null)).toBe("Founders dinner");
    expect(eventTitle("Founders dinner", "   ")).toBe("Founders dinner");
  });

  it("trims the sub-name", () => {
    expect(eventTitle("A", "  B  ")).toBe("A · B");
  });
});
