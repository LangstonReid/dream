import type { SupabaseClient } from "@supabase/supabase-js";
import { beforeEach, describe, expect, test, vi } from "vitest";

import type { DbMatchingRun } from "@/types/database";

import type { LoadedContext } from "./worker";

const run = { id: "run-1" } as DbMatchingRun;

const candidate = { id: "c1", dream_id: "d1", give_id: "g1" };
const score = {
  dream_text_hash: "dh",
  give_text_hash: "gh",
  helpfulness_score: 80,
  triggering_lens: "direct_intent",
  one_line_explanation: "x",
  verification_status: "passed",
  verification_reason: "ok",
};
const missing = {
  code: "PGRST202",
  message: "Could not find the function public.claim_matching_batch",
};

type Rpc = (
  name: string,
  args: Record<string, unknown>,
) => Promise<{ data: unknown; error: unknown }>;

function client(rpc: Rpc, tables: Record<string, unknown[]> = {}) {
  const chain = (rows: unknown[]) => {
    const q: Record<string, unknown> = {};
    for (const m of ["select", "eq", "in"]) q[m] = () => q;
    q.returns = () => Promise.resolve({ data: rows, error: null });
    return q;
  };
  return {
    rpc,
    from: (name: string) => chain(tables[name] ?? []),
  } as unknown as SupabaseClient;
}

// The "batch functions missing" flag lives in the module, so each test loads
// a fresh copy.
async function load() {
  vi.resetModules();
  return import("./worker");
}

beforeEach(() => {
  vi.resetModules();
});

describe("claimBatch", () => {
  test("returns the claimed pairs and their cached scores from one request", async () => {
    const { claimBatch } = await load();
    const rpc = vi.fn<Rpc>(async () => ({
      data: { candidates: [candidate], scores: [score] },
      error: null,
    }));
    const result = await claimBatch(client(rpc), run);
    expect(result).toEqual({ candidates: [candidate], cached: [score] });
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(rpc.mock.calls[0]?.[0]).toBe("claim_matching_batch");
  });

  test("an empty claim is an empty batch", async () => {
    const { claimBatch } = await load();
    const result = await claimBatch(
      client(async () => ({
        data: { candidates: [], scores: [] },
        error: null,
      })),
      run,
    );
    expect(result).toEqual({ candidates: [], cached: [] });
  });

  test("uses the older claim when the database has no batch function, and remembers it", async () => {
    const { claimBatch } = await load();
    const rpc = vi.fn<Rpc>(async (name) =>
      name === "claim_matching_batch"
        ? { data: null, error: missing }
        : { data: [candidate], error: null },
    );
    const first = await claimBatch(client(rpc), run);
    expect(first).toEqual({ candidates: [candidate], cached: null });
    await claimBatch(client(rpc), run);
    const names = rpc.mock.calls.map((call) => call[0]);
    expect(names).toEqual([
      "claim_matching_batch",
      "claim_matching_candidates",
      "claim_matching_candidates",
    ]);
  });

  test("any other error is thrown", async () => {
    const { claimBatch } = await load();
    await expect(
      claimBatch(
        client(async () => ({
          data: null,
          error: { code: "XX000", message: "boom" },
        })),
        run,
      ),
    ).rejects.toThrow("boom");
  });
});

const context: LoadedContext = {
  event: {
    id: "e1",
    category: null,
    location: null,
    ai_match_surfacing_threshold: 75,
    demographics_in_matching: false,
  },
  dreams: [],
  gives: [],
  profiles: new Map([
    [
      "a1",
      {
        attendee_id: "a1",
        occupation: "Old",
        one_liner: null,
        location: "Lahore",
      },
    ],
    [
      "a9",
      {
        attendee_id: "a9",
        occupation: "Kept",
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

describe("refreshSourcesBatched", () => {
  test("returns the current texts from one request and keeps known locations", async () => {
    const { refreshSourcesBatched } = await load();
    const rpc = vi.fn<Rpc>(async () => ({
      data: {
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
        profiles: [{ attendee_id: "a1", occupation: "New", one_liner: "hi" }],
      },
      error: null,
    }));
    const fresh = await refreshSourcesBatched(client(rpc), context, [pair]);
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(rpc.mock.calls[0]?.[1]).toMatchObject({
      p_event_id: "e1",
      p_dream_ids: ["d1"],
      p_give_ids: ["g1"],
      p_attendee_ids: ["a1", "a2"],
    });
    expect(fresh.dreams[0]?.description).toBe("edited");
    expect(fresh.profiles.get("a1")).toMatchObject({
      occupation: "New",
      location: "Lahore",
    });
    // Profiles of people outside the batch are left as the step loaded them.
    expect(fresh.profiles.get("a9")?.occupation).toBe("Kept");
  });

  test("reads the three tables when the database has no such function", async () => {
    const { refreshSourcesBatched } = await load();
    const rpc = vi.fn<Rpc>(async () => ({ data: null, error: missing }));
    const fresh = await refreshSourcesBatched(
      client(rpc, {
        dreams: [
          {
            id: "d1",
            attendee_id: "a1",
            description: "edited",
            category: null,
            tags: [],
          },
        ],
        gives: [],
        attendee_profiles: [],
      }),
      context,
      [pair],
    );
    expect(fresh.dreams[0]?.description).toBe("edited");
  });
});
