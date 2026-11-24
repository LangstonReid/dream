import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { SupabaseClient } from "@supabase/supabase-js";
import type OpenAI from "openai";
import { describe, expect, test } from "vitest";

import { advanceMatchingRun } from "./worker";

const run = {
  id: "run-1",
  event_id: "event-1",
  created_by: "user-1",
  status: "retrieving",
  total_candidates: 0,
  processed_candidates: 0,
  persisted_candidates: 0,
  surfaced_candidates: 0,
  retry_count: 0,
  prompt_version: "v1",
  embedding_model: "embed",
  scoring_model: "score",
  error_message: null,
  started_at: "2026-11-24T07:00:00Z",
  completed_at: null,
  created_at: "2026-11-24T07:00:00Z",
  updated_at: "2026-11-24T07:00:00Z",
  spend_cents: 0,
};

/** A database where another call already holds retrieval for this run. */
function busyDatabase() {
  const updates: Array<{ table: string; patch: unknown }> = [];
  const rpcCalls: string[] = [];
  const from = (table: string) => {
    const query = {
      select: () => query,
      eq: () => query,
      update: (patch: unknown) => {
        updates.push({ table, patch });
        return query;
      },
      single: async () => ({ data: run, error: null }),
      maybeSingle: async () => ({ data: { status: "active" }, error: null }),
      // biome-ignore lint/suspicious/noThenProperty: the real query builder is awaitable, so the fake has to be too
      then: (resolve: (value: { error: null }) => void) =>
        resolve({ error: null }),
    };
    return query;
  };
  const rpc = async (name: string) => {
    rpcCalls.push(name);
    return { data: -1, error: null };
  };
  return {
    client: { from, rpc } as unknown as SupabaseClient,
    updates,
    rpcCalls,
  };
}

describe("retrieval when another call already holds the run", () => {
  test("leaves the run alone and counts no retry", async () => {
    const db = busyDatabase();
    const result = await advanceMatchingRun(
      db.client,
      "run-1",
      {} as unknown as OpenAI,
    );
    expect(result.status).toBe("retrieving");
    expect(db.updates).toEqual([]);
  });

  test("steps out at once instead of asking again until the time budget ends", async () => {
    const db = busyDatabase();
    await advanceMatchingRun(db.client, "run-1", {} as unknown as OpenAI, {
      timeBudgetMs: 5_000,
    });
    expect(db.rpcCalls).toEqual(["retrieve_matching_candidates"]);
  });
});

describe("the single flight migration", () => {
  const sql = readFileSync(
    join(
      process.cwd(),
      "supabase/migrations/20261124000001_retrieval_single_flight.sql",
    ),
    "utf8",
  );

  test("the search keeps its code and moves to a function callers cannot reach", () => {
    expect(sql).toContain("RENAME TO retrieve_matching_candidates_run");
    expect(sql).toContain(
      "REVOKE ALL ON FUNCTION public.retrieve_matching_candidates_run(UUID, UUID, INTEGER)",
    );
  });

  test("the public name takes a per-run lock and returns -1 when it is held", () => {
    expect(sql).toContain("pg_try_advisory_xact_lock");
    expect(sql).toContain("p_run_id::text");
    expect(sql).toContain("RETURN -1;");
  });

  test("the wrapper keeps the five minute limit and the service-role-only grant", () => {
    expect(sql).toContain("SET statement_timeout = '300s'");
    expect(sql).toContain("TO service_role");
    expect(sql).toContain("FROM PUBLIC, anon, authenticated");
  });
});
