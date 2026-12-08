import { describe, expect, it } from "vitest";

import type { Attendee, Dream, Match } from "@/types/entities";

import { buildAttendeeRows, entryViews } from "./attendee-rows";

const match = (over: Partial<Match> & { id: string }): Match =>
  ({
    status: "pending",
    attendeeAId: null,
    attendeeBId: null,
    giveId: null,
    dreamId: null,
    ...over,
  }) as Match;

describe("buildAttendeeRows", () => {
  it("counts live matches and connections per attendee", () => {
    const attendees = [{ id: "a" }, { id: "b" }, { id: "c" }] as Attendee[];
    const matches = [
      match({
        id: "1",
        attendeeAId: "a",
        attendeeBId: "b",
        status: "unlocked",
      }),
      match({ id: "2", attendeeAId: "a", attendeeBId: "c" }),
      match({ id: "3", attendeeAId: "b", attendeeBId: "c", status: "deleted" }),
    ];
    const rows = buildAttendeeRows(attendees, matches);
    expect(rows.map((r) => [r.matchCount, r.connectionCount])).toEqual([
      [2, 1],
      [1, 1],
      [1, 0],
    ]);
  });
});

describe("entryViews", () => {
  it("points an entry at the first live match that used it", () => {
    const dreams = [{ id: "d1" }, { id: "d2" }] as Dream[];
    const matches = [
      match({ id: "m1", dreamId: "d1", status: "deleted" }),
      match({ id: "m2", dreamId: "d1" }),
    ];
    const views = entryViews(dreams, matches, "dreamId");
    expect(views.map((v) => v.matchId)).toEqual(["m2", null]);
  });

  it("ignores declined matches, so every surface agrees an entry is unmatched", () => {
    const dreams = [{ id: "d1" }] as Dream[];
    const matches = [match({ id: "m1", dreamId: "d1", status: "declined" })];
    expect(entryViews(dreams, matches, "dreamId")[0].matchId).toBeNull();
  });
});
