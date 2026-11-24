import { describe, expect, it } from "vitest";

import { placeTooltip } from "./tooltip-position";

const viewport = { width: 1000, height: 800 };
const tip = { width: 200, height: 60 };

describe("placeTooltip", () => {
  it("sits above the trigger, centered, when there is room", () => {
    const placed = placeTooltip(
      { top: 400, left: 450, width: 100, height: 30 },
      tip,
      viewport,
      "top",
    );
    expect(placed.side).toBe("top");
    expect(placed.top).toBe(400 - 6 - 60);
    expect(placed.left).toBe(500 - 100);
  });

  it("flips below a trigger near the top of the window", () => {
    const placed = placeTooltip(
      { top: 20, left: 450, width: 100, height: 30 },
      tip,
      viewport,
      "top",
    );
    expect(placed.side).toBe("bottom");
    expect(placed.top).toBe(20 + 30 + 6);
  });

  it("flips above a trigger near the bottom of the window", () => {
    const placed = placeTooltip(
      { top: 760, left: 450, width: 100, height: 30 },
      tip,
      viewport,
      "bottom",
    );
    expect(placed.side).toBe("top");
  });

  it("stays inside the window at the left edge", () => {
    const placed = placeTooltip(
      { top: 400, left: 0, width: 80, height: 30 },
      { width: 280, height: 60 },
      viewport,
      "top",
    );
    expect(placed.left).toBe(8);
  });

  it("stays inside the window at the right edge", () => {
    const placed = placeTooltip(
      { top: 400, left: 940, width: 50, height: 30 },
      tip,
      viewport,
      "top",
    );
    expect(placed.left).toBe(1000 - 200 - 8);
  });

  it("keeps the preferred side when neither side has room", () => {
    const placed = placeTooltip(
      { top: 40, left: 450, width: 100, height: 30 },
      { width: 200, height: 400 },
      { width: 1000, height: 100 },
      "top",
    );
    expect(placed.side).toBe("top");
  });
});
