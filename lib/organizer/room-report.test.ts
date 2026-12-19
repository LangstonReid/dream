import { describe, expect, test } from "vitest";

import { demoOrganizerData } from "@/lib/demo/organizer-data";
import {
  activitySeries,
  biggestGaps,
  categoryLabel,
  recentChange,
  roomSummary,
  shortName,
  topAsks,
  topHelpers,
  waitingForIntro,
  wantsAndOffers,
} from "./room-report";

const room = Object.values(demoOrganizerData()).find(
  (r) => r.event.id === "demo-founders",
);
if (!room) throw new Error("no founders room");
const { attendees, matches, dreams, gives } = room;

describe("room report", () => {
  test("the summary counts people, not introductions, at each step", () => {
    const s = roomSummary(attendees, matches, dreams, gives);
    expect(s.joined).toBe(attendees.length);
    expect(s.shared).toBeLessThan(s.joined);
    expect(s.introduced).toBeLessThanOrEqual(s.shared);
    expect(s.connected).toBeLessThanOrEqual(s.introduced);
    expect(s.accepted + s.declined).toBeLessThanOrEqual(s.introductions);
    expect(s.acceptanceRate).toBeGreaterThan(0);
    expect(s.acceptanceRate).toBeLessThanOrEqual(1);
  });

  test("a deleted introduction counts for nothing", () => {
    const deleted = matches.map((m) => ({ ...m, status: "deleted" as const }));
    const s = roomSummary(attendees, deleted, dreams, gives);
    expect(s.introductions).toBe(0);
    expect(s.introduced).toBe(0);
    expect(s.acceptanceRate).toBeNull();
  });

  test("wants and offers add up to every Dream and Give", () => {
    const rows = wantsAndOffers(dreams, gives);
    expect(rows.length).toBeLessThanOrEqual(10);
    expect(rows.reduce((n, r) => n + r.dreams, 0)).toBe(dreams.length);
    expect(rows.reduce((n, r) => n + r.gives, 0)).toBe(gives.length);
  });

  test("the biggest gap is a category asked for more than offered", () => {
    const { short, surplus } = biggestGaps(wantsAndOffers(dreams, gives));
    expect(short && short.dreams > short.gives).toBe(true);
    expect(surplus && surplus.gives > surplus.dreams).toBe(true);
  });

  test("categories read in sentence case", () => {
    expect(categoryLabel("raise_money")).toBe("Raise money");
    expect(categoryLabel(null)).toBe("Other");
    expect(shortName("Sara Malik")).toBe("Sara M.");
  });

  test("top asks quote a real Dream from their category", () => {
    const asks = topAsks(dreams, attendees);
    expect(asks).toHaveLength(3);
    for (const ask of asks)
      expect(dreams.some((d) => d.description === ask.quote)).toBe(true);
  });

  test("activity holds every recent introduction", () => {
    const series = activitySeries(matches);
    const total = series.buckets.reduce((n, b) => n + b.introductions, 0);
    expect(total).toBeGreaterThan(0);
    expect(total).toBeLessThanOrEqual(matches.length);
    for (const b of series.buckets)
      expect(b.accepted).toBeLessThanOrEqual(b.introductions);
    const { current, previous } = recentChange(matches);
    expect(current + previous).toBeLessThanOrEqual(matches.length);
  });

  test("helpers are dream makers, waiting people have no introduction", () => {
    const helpers = topHelpers(attendees, matches, gives);
    expect(helpers.length).toBeGreaterThan(0);
    const introduced = new Set(
      matches.flatMap((m) => [m.attendeeAId, m.attendeeBId]),
    );
    for (const a of waitingForIntro(attendees, matches)) {
      expect(a.onboardingCompleted).toBe(true);
      expect(introduced.has(a.id)).toBe(false);
    }
  });
});
