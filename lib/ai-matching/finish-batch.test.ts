import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, test, vi } from "vitest";

import { DROP_REASON } from "./core";
import { spendRow } from "./cost";
import { type BatchResult, finishBatch } from "./worker";

type Rpc = (
  name: string,
  args: Record<string, unknown>,
) => Promise<{ data: unknown; error: unknown }>;

const run = { id: "run-1", event_id: "event-1" };

const result: BatchResult = {
  usage: [
    spendRow("scoring", "gpt-6.1-terra", {
      prompt_tokens: 1000,
      completion_tokens: 200,
    }),
  ],
  sources: [
    {
      candidate_id: "c1",
      dream_id: "d1",
      give_id: "g1",
      dream_attendee_id: "a1",
      give_attendee_id: "a2",
      dream: { description: "Meet an investor", category: null, tags: null },
      give: { description: "I invest", category: "Investors", tags: ["seed"] },
      dream_profile: { occupation: "Founder", one_liner: null },
      give_profile: null,
    },
  ],
  suggestions: [{ dream_id: "d1", give_id: "g1", helpfulness_score: 80 }],
  scores: [{ dream_id: "d1", give_id: "g1", helpfulness_score: 80 }],
  candidates: [{ id: "c1", state: "completed", error_message: null }],
};

function client(rpc: Rpc) {
  return { rpc } as unknown as SupabaseClient;
}

describe("finishBatch", () => {
  test("sends the whole batch in one request", async () => {
    const rpc = vi.fn<Rpc>(async () => ({
      data: { changed: [] },
      error: null,
    }));
    await finishBatch(client(rpc), run, result);
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(rpc).toHaveBeenCalledWith("finish_matching_batch", {
      p_run_id: "run-1",
      p_event_id: "event-1",
      p_usage: result.usage,
      p_sources: result.sources,
      p_suggestions: result.suggestions,
      p_scores: result.scores,
      p_candidates: result.candidates,
      p_changed_reason: DROP_REASON.changed,
    });
  });

  test("returns the candidates whose texts changed while scoring", async () => {
    const changed = await finishBatch(
      client(async () => ({ data: { changed: ["c1"] }, error: null })),
      run,
      result,
    );
    expect(changed).toEqual(["c1"]);
  });

  test("an empty answer means nothing changed", async () => {
    const changed = await finishBatch(
      client(async () => ({ data: null, error: null })),
      run,
      result,
    );
    expect(changed).toEqual([]);
  });

  test("names the migration when the database does not have the function", async () => {
    await expect(
      finishBatch(
        client(async () => ({
          data: null,
          error: {
            code: "PGRST202",
            message: "Could not find the function public.finish_matching_batch",
          },
        })),
        run,
        result,
      ),
    ).rejects.toThrow("20261116000002_finish_matching_batch");
  });

  test("passes any other database error on", async () => {
    await expect(
      finishBatch(
        client(async () => ({
          data: null,
          error: { code: "23505", message: "duplicate key" },
        })),
        run,
        result,
      ),
    ).rejects.toThrow("duplicate key");
  });
});

describe("spendRow", () => {
  test("prices the call once, the way recordUsage does", () => {
    const row = spendRow("verification", "gpt-6.1-terra", {
      prompt_tokens: 1_000_000,
      completion_tokens: 0,
      prompt_tokens_details: { cached_tokens: 1_000_000 },
    });
    expect(row).toEqual({
      purpose: "verification",
      model: "gpt-6.1-terra",
      input_tokens: 1_000_000,
      output_tokens: 0,
      cost_cents: 5,
    });
  });

  test("a call with no usage costs nothing", () => {
    expect(spendRow("scoring", "gpt-6.1-terra", undefined)).toEqual({
      purpose: "scoring",
      model: "gpt-6.1-terra",
      input_tokens: 0,
      output_tokens: 0,
      cost_cents: 0,
    });
  });
});
