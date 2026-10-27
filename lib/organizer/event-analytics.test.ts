import { describe, expect, it } from "vitest";

import type { Attendee, Dream, Give, Match } from "@/types/entities";

import {
  buildFunnel,
  matchSeries,
  mostConnected,
  tierCounts,
} from "./event-analytics";

const attendee = (id: string, onboardingCompleted = true): Attendee =>
  ({ id, name: id, onboardingCompleted }) as Attendee;

const match = (over: Partial<Match> & { id: string }): Match =>
  ({
    status: "pending",
    attendeeAId: null,
    attendeeBId: null,
    giveId: null,
    dreamId: null,
    createdAt: "2026-10-26T10:00:00.000Z",
    ...over,
  }) as Match;

describe("buildFunnel", () => {
  it("counts each stage once per attendee and ignores deleted matches", () => {
    const attendees = [
      attendee("a"),
      attendee("b"),
      attendee("c", false),
      attendee("d"),
    ];
    const matches = [
      match({
        id: "1",
        attendeeAId: "a",
        attendeeBId: "b",
        status: "accepted",
      }),
      match({ id: "2", attendeeAId: "a", attendeeBId: "c" }),
      match({ id: "3", attendeeAId: "d", attendeeBId: "c", status: "deleted" }),
    ];
    expect(buildFunnel(attendees, matches).map((s) => s.count)).toEqual([
      4, 3, 3, 2,
    ]);
  });
});

describe("matchSeries", () => {
  const now = new Date("2026-10-26T12:00:00.000Z");
  const matches = [
    match({ id: "1", createdAt: "2026-10-26T09:00:00.000Z" }),
    match({ id: "2", createdAt: "2026-10-25T09:00:00.000Z" }),
    match({ id: "3", createdAt: "2026-10-01T09:00:00.000Z" }),
    match({
      id: "4",
      createdAt: "2026-10-26T09:00:00.000Z",
      status: "deleted",
    }),
  ];

  it("returns one point per day ending today", () => {
    const series = matchSeries(matches, "7", "daily", now);
    expect(series).toHaveLength(7);
    expect(series.at(-1)).toEqual({ day: "2026-10-26", count: 1 });
    expect(series.at(-2)).toEqual({ day: "2026-10-25", count: 1 });
  });

  it("starts the cumulative line at matches made before the window", () => {
    const series = matchSeries(matches, "7", "cumulative", now);
    expect(series[0].count).toBe(1);
    expect(series.at(-1)?.count).toBe(3);
  });

  it("is empty-safe for the all range", () => {
    expect(matchSeries([], "all", "cumulative", now)).toHaveLength(7);
  });
});

describe("tierCounts", () => {
  it("buckets scores at the tier boundaries", () => {
    const counts = Object.fromEntries(
      tierCounts([95, 90, 89, 80, 79, 70, 69, 0]).map((t) => [t.tier, t.count]),
    );
    expect(counts).toEqual({ excellent: 2, strong: 2, fair: 2, weak: 2 });
  });
});

describe("mostConnected", () => {
  it("ranks by matches and derives the role from whose give or dream it was", () => {
    const attendees = [attendee("a"), attendee("b"), attendee("c")];
    const gives = [{ id: "g1", attendeeId: "a" }] as Give[];
    const dreams = [{ id: "d1", attendeeId: "b" }] as Dream[];
    const matches = [
      match({
        id: "1",
        attendeeAId: "a",
        attendeeBId: "b",
        giveId: "g1",
        dreamId: "d1",
        status: "accepted",
      }),
      match({ id: "2", attendeeAId: "a", attendeeBId: "c" }),
    ];
    const [first, second] = mostConnected(attendees, matches, dreams, gives);
    expect(first).toMatchObject({ matches: 2, connections: 1, role: "maker" });
    expect(first.attendee.id).toBe("a");
    expect(second).toMatchObject({ matches: 1, role: "catcher" });
  });
});
