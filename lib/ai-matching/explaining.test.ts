import type { SupabaseClient } from "@supabase/supabase-js";
import type OpenAI from "openai";
import { describe, expect, test } from "vitest";

import { BudgetExceededError } from "./cost";
import {
  advanceExplanations,
  countUnexplained,
  writeMissingExplanations,
} from "./explaining";

interface Pair {
  id: string;
  attendee_a_id: string;
  attendee_b_id: string;
  helpfulness_score: number;
  give_description: string;
  dream_description: string;
}

const pair = (id: string, score = 82): Pair => ({
  id,
  attendee_a_id: "maker",
  attendee_b_id: "catcher",
  helpfulness_score: score,
  give_description: "I can introduce founders to three hospital CIOs.",
  dream_description: "I need introductions to hospital innovation leaders.",
});

/** A database that hands out the claimed pairs once, and records every call. */
function fakeDatabase(options: {
  claimed: Pair[];
  runSpend?: number;
  budget?: number;
  remaining?: number;
  /** Counts handed out one per query, for tests that need the count to fall. */
  remainingSequence?: number[];
  /** Pairs handed out a batch per claim until none are left. */
  queue?: Pair[];
}) {
  const rpcCalls: Array<{ name: string; args: Record<string, unknown> }> = [];
  const runUpdates: Array<Record<string, unknown>> = [];
  let handedOut = false;

  const table = (name: string) => {
    let updating = false;
    const builder: Record<string, unknown> = {};
    const chain = () => builder;
    builder.select = chain;
    builder.is = chain;
    builder.update = (values: Record<string, unknown>) => {
      updating = true;
      if (name === "matching_runs") runUpdates.push(values);
      return builder;
    };
    // The queries end in different calls, so each table settles where the
    // code under test awaits: `in` for names, `lt` for the count, `eq` after
    // an update, `single` for the budget reads.
    builder.eq = () =>
      updating ? Promise.resolve({ data: null, error: null }) : builder;
    builder.in = () =>
      Promise.resolve({
        data:
          name === "event_attendees"
            ? [
                { id: "maker", name: "Sam Carter" },
                { id: "catcher", name: "Jordan Lee" },
              ]
            : [],
        error: null,
      });
    builder.lt = () =>
      Promise.resolve({
        count:
          options.remainingSequence?.shift() ??
          options.queue?.length ??
          options.remaining ??
          0,
        error: null,
      });
    builder.single = async () =>
      name === "matching_runs"
        ? { data: { spend_cents: options.runSpend ?? 0 }, error: null }
        : { data: { ai_budget_cents: options.budget ?? 2000 }, error: null };
    return builder;
  };

  const client = {
    from: (name: string) => table(name),
    rpc: async (name: string, args: Record<string, unknown>) => {
      rpcCalls.push({ name, args });
      if (name === "claim_explanation_batch") {
        if (options.queue) {
          return { data: options.queue.splice(0, 8), error: null };
        }
        if (handedOut) return { data: [], error: null };
        handedOut = true;
        return { data: options.claimed, error: null };
      }
      if (name === "record_ai_spend") {
        return { data: [{ spend_cents: 1, budget_cents: 2000 }], error: null };
      }
      return { data: null, error: null };
    },
  } as unknown as SupabaseClient;

  return { client, rpcCalls, runUpdates };
}

function fakeOpenAI(reply: () => unknown) {
  return {
    chat: {
      completions: {
        create: async () => {
          const content = reply();
          return {
            choices: [{ message: { content } }],
            usage: { prompt_tokens: 200, completion_tokens: 80 },
          };
        },
      },
    },
  } as unknown as OpenAI;
}

const RUN = { id: "run-1", event_id: "event-1" };

const note = (id: string, summary?: string) => ({
  match_id: id,
  summary:
    summary ??
    "Sam offered introductions to three hospital CIOs. Jordan asked for introductions to hospital leaders.",
  talking_point: "How Sam's last hospital pilot went.",
});

const calls = (
  db: ReturnType<typeof fakeDatabase>,
  name: string,
): Array<Record<string, unknown>> =>
  db.rpcCalls.filter((c) => c.name === name).map((c) => c.args);

describe("writing the notes", () => {
  test("saves the notes that pass and gives the others back without a refund", async () => {
    const db = fakeDatabase({ claimed: [pair("m1"), pair("m2")] });
    const openai = fakeOpenAI(() =>
      JSON.stringify({
        explanations: [
          note("m1"),
          note("m2", "Sam can introduce you to three hospital CIOs."),
        ],
      }),
    );

    await advanceExplanations(db.client, openai, RUN);

    const saved = calls(db, "save_attendee_explanations")[0]?.p_items as Array<{
      id: string;
    }>;
    expect(saved.map((item) => item.id)).toEqual(["m1"]);
    const released = calls(db, "release_explanation_claims")[0];
    expect(released?.p_ids).toEqual(["m2"]);
    // The model was paid for m2, so that try counts.
    expect(released?.p_refund).toBe(false);
  });

  test("spend is recorded against the run", async () => {
    const db = fakeDatabase({ claimed: [pair("m1")] });
    const openai = fakeOpenAI(() =>
      JSON.stringify({ explanations: [note("m1")] }),
    );
    await advanceExplanations(db.client, openai, RUN);
    const spend = calls(db, "record_ai_spend")[0];
    expect(spend?.p_run_id).toBe("run-1");
    expect(spend?.p_purpose).toBe("explanation");
  });

  test("unreadable output saves nothing and keeps each pair's try", async () => {
    const db = fakeDatabase({ claimed: [pair("m1")] });
    await advanceExplanations(
      db.client,
      fakeOpenAI(() => "not json"),
      RUN,
    );
    expect(calls(db, "save_attendee_explanations")).toHaveLength(0);
    const released = calls(db, "release_explanation_claims")[0];
    expect(released?.p_ids).toEqual(["m1"]);
    expect(released?.p_refund).toBe(false);
  });

  test("a failed call gives the claimed pairs back with a refund and re-throws", async () => {
    const db = fakeDatabase({ claimed: [pair("m1"), pair("m2")] });
    const openai = fakeOpenAI(() => {
      throw new Error("429 no credits");
    });
    await expect(advanceExplanations(db.client, openai, RUN)).rejects.toThrow(
      "429 no credits",
    );
    const released = calls(db, "release_explanation_claims")[0];
    expect(released?.p_ids).toEqual(["m1", "m2"]);
    expect(released?.p_refund).toBe(true);
    expect(calls(db, "save_attendee_explanations")).toHaveLength(0);
  });

  test("the model is told when a match is under 75", async () => {
    const db = fakeDatabase({ claimed: [pair("m1", 62)] });
    let sent = "";
    const openai = {
      chat: {
        completions: {
          create: async (request: { messages: Array<{ content: string }> }) => {
            sent = request.messages[1]?.content ?? "";
            return {
              choices: [{ message: { content: '{"explanations":[]}' } }],
              usage: { prompt_tokens: 1, completion_tokens: 1 },
            };
          },
        },
      },
    } as unknown as OpenAI;
    await advanceExplanations(db.client, openai, RUN);
    expect(JSON.parse(sent).matches[0].exact_fit).toBe(false);
  });
});

describe("the run's spend cap", () => {
  test("a run at its cap stops before claiming anything", async () => {
    const db = fakeDatabase({
      claimed: [pair("m1")],
      runSpend: 2000,
      budget: 2000,
    });
    const openai = fakeOpenAI(() => "{}");
    await expect(
      advanceExplanations(db.client, openai, RUN),
    ).rejects.toBeInstanceOf(BudgetExceededError);
    expect(calls(db, "claim_explanation_batch")).toHaveLength(0);
  });
});

describe("when the run ends", () => {
  test("it completes once no pair is left to write", async () => {
    const db = fakeDatabase({ claimed: [pair("m1")], remaining: 0 });
    const openai = fakeOpenAI(() =>
      JSON.stringify({ explanations: [note("m1")] }),
    );
    await advanceExplanations(db.client, openai, RUN);
    expect(db.runUpdates.at(-1)?.status).toBe("completed");
    expect(db.runUpdates.at(-1)?.completed_at).toBeTruthy();
  });

  test("it stays in the stage while pairs are left", async () => {
    const db = fakeDatabase({ claimed: [pair("m1")], remaining: 5 });
    const openai = fakeOpenAI(() =>
      JSON.stringify({ explanations: [note("m1")] }),
    );
    await advanceExplanations(db.client, openai, RUN);
    expect(db.runUpdates.at(-1)?.status).toBeUndefined();
  });

  test("the count of pairs left comes from the database", async () => {
    const db = fakeDatabase({ claimed: [], remaining: 3 });
    expect(await countUnexplained(db.client, "event-1")).toBe(3);
  });
});

describe("notes for pairs revealed after the run finished", () => {
  const goodReply = () =>
    JSON.stringify({ explanations: [note("m1"), note("m2")] });

  test("writes until none are left, and never touches the run", async () => {
    const db = fakeDatabase({
      claimed: [pair("m1"), pair("m2")],
      remainingSequence: [2, 0],
    });
    const left = await writeMissingExplanations(
      db.client,
      fakeOpenAI(goodReply),
      RUN,
    );
    expect(left).toBe(0);
    expect(calls(db, "save_attendee_explanations")).toHaveLength(1);
    // The run is complete: its finish time must not move (FR-MAT-2).
    expect(db.runUpdates).toHaveLength(0);
  });

  test("does nothing when no pair needs a note", async () => {
    const db = fakeDatabase({ claimed: [pair("m1")], remainingSequence: [0] });
    const left = await writeMissingExplanations(
      db.client,
      fakeOpenAI(goodReply),
      RUN,
    );
    expect(left).toBe(0);
    expect(calls(db, "claim_explanation_batch")).toHaveLength(0);
  });

  test("stops when a round writes nothing, instead of looping", async () => {
    const db = fakeDatabase({
      claimed: [pair("m1")],
      remainingSequence: [3, 3],
    });
    const left = await writeMissingExplanations(
      db.client,
      fakeOpenAI(() => '{"explanations":[]}'),
      RUN,
    );
    expect(left).toBe(3);
  });

  test("stops at the run's spend cap", async () => {
    const db = fakeDatabase({
      claimed: [pair("m1")],
      runSpend: 2000,
      budget: 2000,
      remainingSequence: [1],
    });
    await expect(
      writeMissingExplanations(db.client, fakeOpenAI(goodReply), RUN),
    ).rejects.toBeInstanceOf(BudgetExceededError);
    expect(calls(db, "claim_explanation_batch")).toHaveLength(0);
  });
});

describe("the explaining step", () => {
  test("keeps taking batches until every pair has its note, then ends the run", async () => {
    const queue = Array.from({ length: 20 }, (_, i) => pair(`m${i + 1}`));
    const db = fakeDatabase({ claimed: [], queue });
    const asked: string[] = [];
    const openai = {
      chat: {
        completions: {
          create: async (request: { messages: Array<{ content: string }> }) => {
            const body = JSON.parse(request.messages[1]?.content ?? "{}") as {
              matches: Array<{ match_id: string }>;
            };
            const ids = body.matches.map((m) => m.match_id);
            asked.push(...ids);
            return {
              choices: [
                {
                  message: {
                    content: JSON.stringify({
                      explanations: ids.map((id) => note(id)),
                    }),
                  },
                },
              ],
              usage: { prompt_tokens: 200, completion_tokens: 80 },
            };
          },
        },
      },
    } as unknown as OpenAI;

    await advanceExplanations(db.client, openai, RUN, Date.now() + 60_000);

    const saved = calls(db, "save_attendee_explanations").flatMap(
      (args) => args.p_items as Array<{ id: string }>,
    );
    expect(saved.map((item) => item.id).sort()).toEqual(
      Array.from({ length: 20 }, (_, i) => `m${i + 1}`).sort(),
    );
    // Each pair is asked about once, so none is paid for twice.
    expect(new Set(asked).size).toBe(20);
    expect(asked).toHaveLength(20);
    expect(db.runUpdates.at(-1)).toMatchObject({ status: "completed" });
  });
});
