import { describe, expect, test } from "vitest";

import { safetyIdentifier } from "./safety";

describe("safetyIdentifier", () => {
  test("is stable for one id and different for another", () => {
    expect(safetyIdentifier("a")).toBe(safetyIdentifier("a"));
    expect(safetyIdentifier("a")).not.toBe(safetyIdentifier("b"));
  });

  test("is a short hash that does not contain the id", () => {
    const id = "6f1c2d3e-0000-4000-8000-123456789abc";
    const out = safetyIdentifier(id);
    expect(out).toMatch(/^[0-9a-f]{32}$/);
    expect(out).not.toContain(id);
  });
});
