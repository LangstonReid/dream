import type { SupabaseClient } from "@supabase/supabase-js";
import { beforeEach, describe, expect, test, vi } from "vitest";

import type { DbMatchingRun } from "@/types/database";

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
      data: { candidates: [candidate], scores: [score], spend_cents: "12.5" },
      error: null,
    }));
    const result = await claimBatch(client(rpc), run);
    expect(result).toEqual({
      candidates: [candidate],
      cached: [score],
      spendCents: 12.5,
    });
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
    expect(result).toEqual({ candidates: [], cached: [], spendCents: null });
  });

  test("uses the older claim when the database has no batch function, and remembers it", async () => {
    const { claimBatch } = await load();
    const rpc = vi.fn<Rpc>(async (name) =>
      name === "claim_matching_batch"
        ? { data: null, error: missing }
        : { data: [candidate], error: null },
    );
    const first = await claimBatch(client(rpc), run);
    expect(first).toEqual({
      candidates: [candidate],
      cached: null,
      spendCents: null,
    });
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
