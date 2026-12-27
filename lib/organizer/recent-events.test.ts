import { describe, expect, it } from "vitest";

import { sortByRecent } from "./recent-events";

const ev = (id: string, createdAt: string) => ({ id, createdAt });

describe("sortByRecent", () => {
  const events = [
    ev("a", "2026-01-01T00:00:00Z"),
    ev("b", "2026-03-01T00:00:00Z"),
    ev("c", "2026-02-01T00:00:00Z"),
    ev("d", "2026-04-01T00:00:00Z"),
  ];

  it("lists the most recently opened first", () => {
    const out = sortByRecent(events, { a: 300, c: 100, b: 200 });
    expect(out.map((e) => e.id)).toEqual(["a", "b", "c", "d"]);
  });

  it("puts events never opened after opened ones, newest first", () => {
    const out = sortByRecent(events, { a: 1 });
    expect(out.map((e) => e.id)).toEqual(["a", "d", "b", "c"]);
  });

  it("falls back to newest created when nothing was opened", () => {
    expect(sortByRecent(events, {}).map((e) => e.id)).toEqual([
      "d",
      "b",
      "c",
      "a",
    ]);
  });

  it("does not change the list it was given", () => {
    const copy = [...events];
    sortByRecent(events, { c: 5 });
    expect(events).toEqual(copy);
  });
});
