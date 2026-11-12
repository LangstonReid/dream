import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, test } from "vitest";

import { balanceEventMatches } from "./balancing";

interface Pair {
  id: string;
  attendee_a_id: string;
  attendee_b_id: string;
  helpfulness_score: number;
  created_at: string;
}

const pair = (
  id: string,
  giver: string,
  dreamer: string,
  score = 90,
): Pair => ({
  id,
  attendee_a_id: giver,
  attendee_b_id: dreamer,
  helpfulness_score: score,
  created_at: "2026-10-30T00:00:00Z",
});

/** A database that serves fixed rows and records what the loader asks for. */
function fakeDatabase(options: {
  threshold?: number;
  maxPerPerson?: number;
  pairs: Pair[];
  matches?: Array<{ attendee_a_id: string; attendee_b_id: string }>;
  ready?: string[];
}) {
  const notCalls: Array<{ table: string; args: unknown[] }> = [];
  const applied: Array<Record<string, unknown>> = [];

  const table = (name: string) => {
    const builder: Record<string, unknown> = {};
    for (const method of ["select", "eq", "neq", "is", "order"]) {
      builder[method] = () => builder;
    }
    builder.not = (...args: unknown[]) => {
      notCalls.push({ table: name, args });
      return builder;
    };
    builder.single = async () => ({
      data: {
        ai_match_surfacing_threshold: options.threshold ?? 75,
        ai_max_matches_per_person: options.maxPerPerson ?? 7,
      },
      error: null,
    });
    // Like the real server: the rows on the first page, nothing after it.
    builder.range = async (from: number) => ({
      data:
        from > 0
          ? []
          : name === "matches"
            ? (options.matches ?? [])
            : options.pairs,
      error: null,
    });
    return builder;
  };

  const client = {
    from: (name: string) => table(name),
    rpc: (name: string, args: Record<string, unknown>) => {
      if (name === "list_ready_attendees") {
        return {
          range: async (from: number) => ({
            data:
              from > 0
                ? []
                : (options.ready ?? []).map((attendee_id) => ({ attendee_id })),
            error: null,
          }),
        };
      }
      applied.push(args);
      return Promise.resolve({ data: null, error: null });
    },
  } as unknown as SupabaseClient;

  return { client, notCalls, applied };
}

const shownIds = (applied: Array<Record<string, unknown>>) =>
  (applied[0]?.p_suggestions as Array<{ id: string; shown: boolean }>)
    .filter((row) => row.shown)
    .map((row) => row.id);

describe("balancing an event's pairs", () => {
  test("a declined or deleted match does not count toward a person's matches", async () => {
    const db = fakeDatabase({ pairs: [pair("s1", "g", "d")] });
    await balanceEventMatches(db.client, { eventId: "e", runId: "r" });
    const onMatches = db.notCalls.find((call) => call.table === "matches");
    expect(onMatches?.args).toEqual(["status", "in", '("declined","deleted")']);
  });

  test("uses the limit per person the event holds", async () => {
    const pairs = Array.from({ length: 6 }, (_, i) =>
      pair(`s${i}`, `g${i}`, "hub", 90 - i),
    );
    const db = fakeDatabase({ pairs, maxPerPerson: 4 });
    await balanceEventMatches(db.client, { eventId: "e", runId: "r" });
    expect(shownIds(db.applied)).toEqual(["s0", "s1", "s2", "s3"]);
  });

  test("matches a person already has count toward their limit", async () => {
    const pairs = Array.from({ length: 5 }, (_, i) =>
      pair(`s${i}`, `g${i}`, "hub", 90 - i),
    );
    const db = fakeDatabase({
      pairs,
      maxPerPerson: 7,
      matches: [
        { attendee_a_id: "x", attendee_b_id: "hub" },
        { attendee_a_id: "y", attendee_b_id: "hub" },
        { attendee_a_id: "z", attendee_b_id: "hub" },
        { attendee_a_id: "w", attendee_b_id: "hub" },
        { attendee_a_id: "v", attendee_b_id: "hub" },
      ],
    });
    await balanceEventMatches(db.client, { eventId: "e", runId: "r" });
    // Five existing matches leave room for two more.
    expect(shownIds(db.applied)).toHaveLength(2);
  });

  test("saves the result for the run in one call", async () => {
    const db = fakeDatabase({
      pairs: [pair("s1", "g", "d")],
      ready: ["g", "d", "loner"],
    });
    await balanceEventMatches(db.client, { eventId: "e", runId: "run-9" });
    expect(db.applied).toHaveLength(1);
    expect(db.applied[0]?.p_run_id).toBe("run-9");
    const needs = db.applied[0]?.p_needs as Array<{ attendee_id: string }>;
    expect(needs.map((n) => n.attendee_id)).toContain("loner");
  });
});
