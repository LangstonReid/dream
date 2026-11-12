import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, test } from "vitest";

import { loadContext } from "./worker";

/**
 * A fake database whose server returns at most `cap` rows per request, as a
 * hosted Supabase project does by default, and says nothing when it cuts off.
 */
function fakeDb(
  tables: Record<string, Array<Record<string, unknown>>>,
  cap = 1000,
) {
  const builder = (rows: Array<Record<string, unknown>>) => {
    const q: Record<string, unknown> = {};
    for (const m of ["select", "eq", "not", "order"]) q[m] = () => q;
    // The list reads end in `.range`, which is where the cap applies.
    q.range = (from: number, to: number) =>
      Promise.resolve({
        data: rows.slice(from, Math.min(to + 1, from + cap)),
        error: null,
      });
    q.single = () => Promise.resolve({ data: rows[0], error: null });
    return q;
  };
  return {
    from: (t: string) => builder(tables[t] ?? []),
  } as unknown as SupabaseClient;
}

describe("loadContext", () => {
  test("loads every Dream and Give of an event larger than one request can return", async () => {
    const n = 2500;
    const dreams = Array.from({ length: n }, (_, i) => ({
      id: `d${i}`,
      attendee_id: `a${i % 900}`,
      description: `dream ${i}`,
      category: null,
      tags: [],
    }));
    const gives = dreams.map((d, i) => ({
      ...d,
      id: `g${i}`,
      description: `give ${i}`,
    }));
    const profiles = Array.from({ length: 900 }, (_, i) => ({
      attendee_id: `a${i}`,
      occupation: "x",
      one_liner: null,
    }));
    const context = await loadContext(
      fakeDb({
        events: [
          {
            id: "e1",
            category: null,
            location: null,
            ai_match_surfacing_threshold: 75,
            demographics_in_matching: false,
          },
        ],
        dreams,
        gives,
        attendee_profiles: profiles,
        event_attendees: [],
      }),
      "e1",
    );
    expect(context.dreams).toHaveLength(n);
    expect(context.gives).toHaveLength(n);
    expect(context.profiles.size).toBe(900);
  });
});
