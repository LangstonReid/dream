import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, test } from "vitest";

import { costCents } from "@/lib/ai/models";

import {
  assertBudget,
  BudgetExceededError,
  recordUsage,
  sumUsage,
} from "./cost";

/** Just enough of the query builder for the two reads assertBudget makes. */
function fakeClient(rows: {
  run: { spend_cents: number | string } | null;
  event: { ai_budget_cents: number } | null;
}): SupabaseClient {
  return {
    from: (table: string) => {
      const row = table === "matching_runs" ? rows.run : rows.event;
      const builder = {
        select: () => builder,
        eq: () => builder,
        single: async () =>
          row
            ? { data: row, error: null }
            : { data: null, error: { message: `${table} not found` } },
      };
      return builder;
    },
  } as unknown as SupabaseClient;
}

const IDS = { eventId: "event-1", runId: "run-1" };

describe("assertBudget: the cap is per run", () => {
  test("a run under its cap may keep going", async () => {
    const client = fakeClient({
      run: { spend_cents: 1999.9 },
      event: { ai_budget_cents: 2000 },
    });
    await expect(assertBudget(client, IDS)).resolves.toBeUndefined();
  });

  test("a run that reached its cap is stopped", async () => {
    const client = fakeClient({
      run: { spend_cents: 2000 },
      event: { ai_budget_cents: 2000 },
    });
    await expect(assertBudget(client, IDS)).rejects.toBeInstanceOf(
      BudgetExceededError,
    );
  });

  test("spend arriving as a string from the database still compares as a number", async () => {
    const client = fakeClient({
      run: { spend_cents: "2000.5000" },
      event: { ai_budget_cents: 2000 },
    });
    await expect(assertBudget(client, IDS)).rejects.toBeInstanceOf(
      BudgetExceededError,
    );
  });

  test("a new run starts at zero even when earlier runs spent the cap", async () => {
    // Earlier runs live on the event's lifetime total, which is not read here.
    const client = fakeClient({
      run: { spend_cents: 0 },
      event: { ai_budget_cents: 2000 },
    });
    await expect(assertBudget(client, IDS)).resolves.toBeUndefined();
  });

  test("a missing run is an error, not a free pass", async () => {
    const client = fakeClient({ run: null, event: { ai_budget_cents: 2000 } });
    await expect(assertBudget(client, IDS)).rejects.toThrow(
      "matching_runs not found",
    );
  });
});

describe("BudgetExceededError", () => {
  test("tells the organizer the run stopped and did not use one of their runs", () => {
    const error = new BudgetExceededError(2001, 2000);
    expect(error.message).toContain("reached its spend limit");
    expect(error.message).toContain("does not use one of your runs");
    expect(error.spendCents).toBe(2001);
    expect(error.budgetCents).toBe(2000);
  });
});

describe("recordUsage", () => {
  function rpcClient(row: { spend_cents: number; budget_cents: number }) {
    const calls: Array<Record<string, unknown>> = [];
    const client = {
      rpc: async (_name: string, args: Record<string, unknown>) => {
        calls.push(args);
        return { data: [row], error: null };
      },
    } as unknown as SupabaseClient;
    return { client, calls };
  }

  test("reports the run as over budget once its spend reaches the cap", async () => {
    const { client, calls } = rpcClient({
      spend_cents: 2000,
      budget_cents: 2000,
    });
    const result = await recordUsage(client, {
      eventId: "event-1",
      runId: "run-1",
      purpose: "scoring",
      model: "any-model",
      usage: { prompt_tokens: 10, completion_tokens: 5 },
    });
    expect(result.overBudget).toBe(true);
    expect(calls[0]?.p_run_id).toBe("run-1");
  });

  test("a run under its cap is not over budget", async () => {
    const { client } = rpcClient({ spend_cents: 12, budget_cents: 2000 });
    const result = await recordUsage(client, {
      eventId: "event-1",
      runId: "run-1",
      purpose: "scoring",
      model: "any-model",
      usage: { prompt_tokens: 10, completion_tokens: 5 },
    });
    expect(result.overBudget).toBe(false);
    expect(result.spendCents).toBe(12);
  });
});

describe("sumUsage", () => {
  const calls = [
    {
      prompt_tokens: 334,
      completion_tokens: 40,
      prompt_tokens_details: { cached_tokens: 0 },
    },
    {
      prompt_tokens: 2165,
      completion_tokens: 151,
      prompt_tokens_details: { cached_tokens: 1887 },
    },
    { prompt_tokens: 331, completion_tokens: 44 },
  ];

  test("adds the tokens of every call", () => {
    expect(sumUsage(calls)).toEqual({
      prompt_tokens: 2830,
      completion_tokens: 235,
      total_tokens: 3065,
      prompt_tokens_details: { cached_tokens: 1887 },
    });
  });

  test("costs what the calls cost one by one", () => {
    const model = "gpt-6.1-terra";
    const one = (u: (typeof calls)[number]) =>
      costCents(
        model,
        u.prompt_tokens,
        u.completion_tokens,
        u.prompt_tokens_details?.cached_tokens ?? 0,
      );
    const separately = calls.reduce((sum, u) => sum + one(u), 0);
    const total = sumUsage(calls);
    const together = costCents(
      model,
      total.prompt_tokens ?? 0,
      total.completion_tokens ?? 0,
      total.prompt_tokens_details?.cached_tokens ?? 0,
    );
    expect(together).toBeCloseTo(separately, 10);
  });

  test("treats missing usage as nothing", () => {
    expect(sumUsage([undefined, null])).toEqual({
      prompt_tokens: 0,
      completion_tokens: 0,
      total_tokens: 0,
      prompt_tokens_details: { cached_tokens: 0 },
    });
  });
});
