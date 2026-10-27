/**
 * What the Attendees table and drawer show about each person, worked out from
 * rows the event already has. Deleted matches count for nothing.
 */

import type { Attendee, Dream, Give, Match } from "@/types/entities";

export interface AttendeeRow {
  attendee: Attendee;
  matchCount: number;
  /** Matches someone has accepted. */
  connectionCount: number;
}

const CONNECTED = new Set<string>(["accepted", "unlocked"]);

export function buildAttendeeRows(
  attendees: Attendee[],
  matches: Match[],
): AttendeeRow[] {
  const counts = new Map<string, { matches: number; connections: number }>();
  for (const match of matches) {
    if (match.status === "deleted") continue;
    for (const id of [match.attendeeAId, match.attendeeBId]) {
      if (!id) continue;
      const entry = counts.get(id) ?? { matches: 0, connections: 0 };
      entry.matches += 1;
      if (CONNECTED.has(match.status)) entry.connections += 1;
      counts.set(id, entry);
    }
  }
  return attendees.map((attendee) => ({
    attendee,
    matchCount: counts.get(attendee.id)?.matches ?? 0,
    connectionCount: counts.get(attendee.id)?.connections ?? 0,
  }));
}

export interface EntryView {
  id: string;
  description: string;
  category: string | null;
  tags: string[];
  /** The live match this dream or give was used in, if any. Declined and deleted matches do not count. */
  matchId: string | null;
}

/** Each dream and give, with the live match it was used in. */
export function entryViews(
  entries: Array<Dream | Give>,
  matches: Match[],
  field: "dreamId" | "giveId",
): EntryView[] {
  const matchByEntry = new Map<string, string>();
  for (const match of matches) {
    const entryId = match[field];
    const live = match.status !== "deleted" && match.status !== "declined";
    if (live && entryId && !matchByEntry.has(entryId)) {
      matchByEntry.set(entryId, match.id);
    }
  }
  return entries.map((entry) => ({
    id: entry.id,
    description: entry.description,
    category: entry.category,
    tags: entry.tags,
    matchId: matchByEntry.get(entry.id) ?? null,
  }));
}
