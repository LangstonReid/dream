import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, test } from "vitest";

import { type LoadedContext, refreshPairSources } from "./worker";

/** A client whose every table answers with fixed rows, whatever the filters. */
function fakeClient(tables: Record<string, unknown[]>): SupabaseClient {
  const chain = (rows: unknown[]) => {
    const q: Record<string, unknown> = {};
    for (const m of ["select", "eq", "in"]) q[m] = () => q;
    q.returns = () => Promise.resolve({ data: rows, error: null });
    return q;
  };
  return { from: (t: string) => chain(tables[t] ?? []) } as never;
}

const context: LoadedContext = {
  event: {
    id: "e1",
    category: "Sales",
    location: "Lahore",
    ai_match_surfacing_threshold: 75,
    demographics_in_matching: true,
  },
  dreams: [
    {
      id: "d1",
      attendee_id: "a1",
      description: "old",
      category: null,
      tags: [],
    },
  ],
  gives: [],
  profiles: new Map([
    [
      "a1",
      {
        attendee_id: "a1",
        occupation: "Old job",
        one_liner: null,
        location: "Karachi",
      },
    ],
    [
      "a9",
      {
        attendee_id: "a9",
        occupation: "Untouched",
        one_liner: null,
        location: null,
      },
    ],
  ]),
};
const pair = {
  dreamId: "d1",
  giveId: "g1",
  dreamAttendeeId: "a1",
  giveAttendeeId: "a2",
};

describe("refreshPairSources", () => {
  test("returns the text as it is now, not as the step loaded it", async () => {
    const fresh = await refreshPairSources(
      fakeClient({
        dreams: [
          {
            id: "d1",
            attendee_id: "a1",
            description: "edited",
            category: null,
            tags: [],
          },
        ],
        gives: [
          {
            id: "g1",
            attendee_id: "a2",
            description: "a give",
            category: null,
            tags: [],
          },
        ],
      }),
      context,
      [pair],
    );
    expect(fresh.dreams[0]?.description).toBe("edited");
    expect(fresh.gives).toHaveLength(1);
  });

  test("a Dream that was deleted is simply absent", async () => {
    const fresh = await refreshPairSources(fakeClient({}), context, [pair]);
    expect(fresh.dreams).toEqual([]);
  });

  test("keeps the loaded location and other people's profiles", async () => {
    const fresh = await refreshPairSources(
      fakeClient({
        attendee_profiles: [
          { attendee_id: "a1", occupation: "New job", one_liner: "Hi" },
        ],
      }),
      context,
      [pair],
    );
    expect(fresh.profiles.get("a1")).toMatchObject({
      occupation: "New job",
      location: "Karachi",
    });
    expect(fresh.profiles.get("a9")?.occupation).toBe("Untouched");
  });
});
