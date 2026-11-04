import { describe, expect, test } from "vitest";

import { demoAttendeeHome } from "./attendee";

describe("demoAttendeeHome", () => {
  const data = demoAttendeeHome();

  test("totals add up to the entries and events shown", () => {
    expect(data.totals.dreams + data.totals.gives).toBe(data.entries.length);
    expect(data.totals.events).toBe(data.events.length);
  });

  test("waiting is the part of matches that needs the person", () => {
    const ids = new Set(data.matches.map((m) => m.id));
    for (const m of data.waiting) {
      expect(ids.has(m.id)).toBe(true);
      expect(m.reason).not.toBe("introduced");
    }
  });

  test("every match and entry belongs to an event in the demo", () => {
    const events = new Set(data.events.map((e) => e.id));
    for (const m of data.matches) expect(events.has(m.eventId)).toBe(true);
    for (const e of data.entries)
      if (e.eventId) expect(events.has(e.eventId)).toBe(true);
  });

  test("sample text has no em dashes", () => {
    const text = JSON.stringify(data);
    expect(text.includes("—")).toBe(false);
  });
});
