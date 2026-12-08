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

/** A database whose retrieval slices answer with the given replies, in order. */
function database(replies: unknown[]) {
  const updates: Array<{ table: string; patch: unknown }> = [];
  const rpcCalls: string[] = [];
  // The run as the database holds it. Once retrieval hands it to scoring the
  // fake calls it finished, so the loop ends where this test stops looking.
  let current: Record<string, unknown> = { ...run };
  const from = (table: string) => {
    const query = {
      select: () => query,
      eq: () => query,
      update: (patch: unknown) => {
        updates.push({ table, patch });
        if (table === "matching_runs") {
          const next = { ...current, ...(patch as object) };
          if ((patch as { status?: string }).status === "scoring") {
            next.status = "completed";
          }
          current = next;
        }
        return query;
      },
      single: async () => ({ data: current, error: null }),
      maybeSingle: async () => ({ data: { status: "active" }, error: null }),
      // biome-ignore lint/suspicious/noThenProperty: the real query builder is awaitable, so the fake has to be too
      then: (resolve: (value: { error: null }) => void) =>
        resolve({ error: null }),
    };
    return query;
  };
  const rpc = async (name: string) => {
    rpcCalls.push(name);
    return {
      data: replies[Math.min(rpcCalls.length, replies.length) - 1],
      error: null,
    };
  };
  return {
    client: { from, rpc } as unknown as SupabaseClient,
    updates,
    rpcCalls,
  };
}

const busy = { busy: true };

describe("retrieval when another call already holds the run", () => {
  test("leaves the run alone and counts no retry", async () => {
    const db = database([busy]);
    const result = await advanceMatchingRun(
      db.client,
      "run-1",
      {} as unknown as OpenAI,
    );
    expect(result.status).toBe("retrieving");
    expect(db.updates).toEqual([]);
  });

  test("steps out at once instead of asking again until the time budget ends", async () => {
    const db = database([busy]);
    await advanceMatchingRun(db.client, "run-1", {} as unknown as OpenAI, {
      timeBudgetMs: 5_000,
    });
    expect(db.rpcCalls).toEqual(["retrieve_matching_candidates_slice"]);
  });
});

describe("retrieval in slices", () => {
  const slice = "retrieve_matching_candidates_slice";

  test("keeps asking for the next slice until the last one, then moves on to scoring", async () => {
    const db = database([
      { inserted: 1500, done: false },
      { inserted: 1500, done: false },
      { inserted: 900, done: true },
    ]);
    await advanceMatchingRun(db.client, "run-1", {} as unknown as OpenAI, {
      timeBudgetMs: 60_000,
    });
    expect(db.rpcCalls).toEqual([slice, slice, slice]);
    const toScoring = db.updates.find(
      (u) => (u.patch as { status?: string }).status === "scoring",
    );
    expect(toScoring).toBeDefined();
  });

  test("an event that fits in one slice is one call", async () => {
    const db = database([{ inserted: 4800, done: true }]);
    await advanceMatchingRun(db.client, "run-1", {} as unknown as OpenAI, {
      timeBudgetMs: 60_000,
    });
    expect(db.rpcCalls).toEqual([slice]);
  });

  test("stops when the time budget ends and leaves the run in retrieval to resume", async () => {
    const db = database([
      { inserted: 1500, done: false },
      { inserted: 1500, done: false },
    ]);
    const result = await advanceMatchingRun(
      db.client,
      "run-1",
      {} as unknown as OpenAI,
    );
    expect(db.rpcCalls).toEqual([slice]);
    expect(result.status).toBe("retrieving");
    expect(db.updates).toEqual([]);
  });
});

describe("the slices migration", () => {
  const sql = readFileSync(
    join(
      process.cwd(),
      "supabase/migrations/20261124000002_retrieval_in_slices.sql",
    ),
    "utf8",
  );
  const original = readFileSync(
    join(
      process.cwd(),
      "supabase/migrations/20261113000003_retrieval_exact_within_event.sql",
    ),
    "utf8",
  );
  const searchOf = (text: string, end: string) =>
    text.slice(text.indexOf("  WITH excluded_pairs AS ("), text.indexOf(end));

  test("the search is the existing one, with only the slice filter added", () => {
    const before = searchOf(original, "  SELECT COUNT(*) INTO v_inserted");
    const after = searchOf(sql, "  SELECT COUNT(*) INTO v_inserted").replace(
      "      AND e.dream_id = ANY(v_slice)\n",
      "",
    );
    expect(after).toBe(before);
    expect(sql).toContain("AND e.dream_id = ANY(v_slice)");
  });

  test("the run remembers where it stopped", () => {
    expect(sql).toContain("ADD COLUMN IF NOT EXISTS retrieval_cursor UUID");
    expect(sql).toContain(
      "SET retrieval_cursor = v_slice[cardinality(v_slice)]",
    );
    expect(sql).toContain("v_after IS NULL OR e.dream_id > v_after");
  });

  test("a slice is sized by the work and keeps the run lock", () => {
    expect(sql).toContain("p_comparisons / GREATEST(v_gives, 1)");
    expect(sql).toContain("pg_try_advisory_xact_lock");
    expect(sql).toContain("jsonb_build_object('busy', true)");
  });

  test("the function keeps the five minute limit and the service-only grant", () => {
    expect(sql).toContain("SET statement_timeout = '300s'");
    expect(sql).toContain("FROM PUBLIC, anon, authenticated");
    expect(sql).toContain("TO service_role");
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

describe("the read vectors once migration", () => {
  const read = (name: string) =>
    readFileSync(join(process.cwd(), "supabase/migrations", name), "utf8");
  const functionOf = (sql: string) =>
    sql.slice(
      sql.indexOf(
        "CREATE OR REPLACE FUNCTION public.retrieve_matching_candidates_slice(",
      ),
      sql.indexOf(
        "REVOKE ALL ON FUNCTION public.retrieve_matching_candidates_slice",
      ),
    );
  const previous = functionOf(read("20261124000002_retrieval_in_slices.sql"));
  const next = functionOf(
    read("20261124000003_retrieval_read_vectors_once.sql"),
  );

  test("the function is the previous one except for the two lines that name the vector", () => {
    const restored = next
      .replace(
        "    SELECT e.dream_id, e.attendee_id, e.text_hash,\n           subvector(e.embedding, 1, vector_dims(e.embedding)) AS embedding,",
        "    SELECT e.dream_id, e.attendee_id, e.text_hash, e.embedding,",
      )
      .replace(
        "    SELECT ge.give_id, ge.attendee_id, ge.text_hash,\n           subvector(ge.embedding, 1, vector_dims(ge.embedding)) AS embedding,",
        "    SELECT ge.give_id, ge.attendee_id, ge.text_hash, ge.embedding,",
      );
    expect(restored).toBe(previous);
  });

  test("it copies the whole vector, value for value, on both sides", () => {
    expect(next).toContain(
      "subvector(e.embedding, 1, vector_dims(e.embedding))",
    );
    expect(next).toContain(
      "subvector(ge.embedding, 1, vector_dims(ge.embedding))",
    );
  });

  test("it keeps the signature, the lock, the limit and the service-only grant", () => {
    expect(next).toContain("p_comparisons INTEGER DEFAULT 1500000");
    expect(next).toContain("pg_try_advisory_xact_lock");
    expect(next).toContain("SET statement_timeout = '300s'");
    const sql = read("20261124000003_retrieval_read_vectors_once.sql");
    expect(sql).toContain("FROM PUBLIC, anon, authenticated");
    expect(sql).toContain("TO service_role");
  });
});
