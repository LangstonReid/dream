import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";

import { eventsService } from "./events.service";

/**
 * A chainable stand-in for the Supabase query builder that records which
 * filters were applied, so the test can see how events were scoped.
 */
function fakeSupabase(membership: { organization_id: string } | null) {
  const filters: Array<[string, unknown]> = [];
  const eventsQuery = {
    select: () => eventsQuery,
    eq: (column: string, value: unknown) => {
      filters.push([column, value]);
      return eventsQuery;
    },
    order: () => eventsQuery,
    returns: () => Promise.resolve({ data: [], error: null }),
  };
  const membersQuery = {
    select: () => membersQuery,
    eq: () => membersQuery,
    maybeSingle: () => Promise.resolve({ data: membership, error: null }),
  };
  const client = {
    from: (table: string) =>
      table === "organization_members" ? membersQuery : eventsQuery,
  } as unknown as SupabaseClient;
  return { client, filters };
}

describe("eventsService.getEventsByOrganizer", () => {
  it("lists the events of the organizer's organization", async () => {
    const { client, filters } = fakeSupabase({ organization_id: "org-1" });
    await eventsService.getEventsByOrganizer(client, "user-1");
    expect(filters).toEqual([["organization_id", "org-1"]]);
  });

  it("falls back to events the organizer created when they have no organization", async () => {
    const { client, filters } = fakeSupabase(null);
    await eventsService.getEventsByOrganizer(client, "user-1");
    expect(filters).toEqual([["organizer_id", "user-1"]]);
  });
});
