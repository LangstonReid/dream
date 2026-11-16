import type { SupabaseClient } from "@supabase/supabase-js";

import { costCents } from "@/lib/ai/models";
import { matchingRunStopped } from "@/lib/copy/matching";

/**
 * A run reached its spend cap (FR-MAT-3). The message is what the organizer
 * reads on the run, so it says plainly that the run stopped and did not use
 * one of their runs.
 */
export class BudgetExceededError extends Error {
  constructor(
    public readonly spendCents: number,
    public readonly budgetCents: number,
  ) {
    super(matchingRunStopped.budget);
    this.name = "BudgetExceededError";
  }
}

export interface Usage {
  prompt_tokens?: number;
  completion_tokens?: number;
  total_tokens?: number;
  prompt_tokens_details?: { cached_tokens?: number } | null;
}

/**
 * The usage of several calls added together, so a batch is recorded once. The
 * price is linear in tokens, so this costs exactly what the calls cost one by
 * one.
 */
export function sumUsage(usages: Array<Usage | undefined | null>): Usage {
  let prompt = 0;
  let completion = 0;
  let cached = 0;
  for (const usage of usages) {
    prompt += usage?.prompt_tokens ?? 0;
    completion += usage?.completion_tokens ?? 0;
    cached += usage?.prompt_tokens_details?.cached_tokens ?? 0;
  }
  return {
    prompt_tokens: prompt,
    completion_tokens: completion,
    total_tokens: prompt + completion,
    prompt_tokens_details: { cached_tokens: cached },
  };
}

/**
 * Record one model call and return where spending stands. Every OpenAI call in
 * the matcher goes through here. With a run id, `spendCents` is that run's
 * spend and `overBudget` means the run reached its cap. Without one (an
 * embedding written at onboarding), it is the event's lifetime spend.
 */
export type SpendPurpose =
  | "embedding"
  | "scoring"
  | "verification"
  | "explanation";

export interface SpendRow {
  purpose: SpendPurpose;
  model: string;
  input_tokens: number;
  output_tokens: number;
  cost_cents: number;
}

export function spendRow(
  purpose: SpendPurpose,
  model: string,
  usage: Usage | undefined | null,
): SpendRow {
  const input = usage?.prompt_tokens ?? 0;
  const output = usage?.completion_tokens ?? 0;
  return {
    purpose,
    model,
    input_tokens: input,
    output_tokens: output,
    cost_cents: costCents(
      model,
      input,
      output,
      usage?.prompt_tokens_details?.cached_tokens ?? 0,
    ),
  };
}

export async function recordUsage(
  supabase: SupabaseClient,
  args: {
    eventId: string;
    runId: string | null;
    purpose: SpendPurpose;
    model: string;
    usage: Usage | undefined | null;
  },
): Promise<{ spendCents: number; budgetCents: number; overBudget: boolean }> {
  const row = spendRow(args.purpose, args.model, args.usage);
  const { data, error } = await supabase.rpc("record_ai_spend", {
    p_event_id: args.eventId,
    p_run_id: args.runId,
    p_purpose: row.purpose,
    p_model: row.model,
    p_input_tokens: row.input_tokens,
    p_output_tokens: row.output_tokens,
    p_cost_cents: row.cost_cents,
  });
  if (error) throw new Error(error.message);
  const result = data?.[0];
  const spendCents = result?.spend_cents ?? 0;
  const budgetCents = result?.budget_cents ?? 0;
  return { spendCents, budgetCents, overBudget: spendCents >= budgetCents };
}

/** The event's spend cap per run, in cents. */
export async function loadBudgetCents(
  supabase: SupabaseClient,
  eventId: string,
): Promise<number> {
  const event = await supabase
    .from("events")
    .select("ai_budget_cents")
    .eq("id", eventId)
    .single<{ ai_budget_cents: number }>();
  if (event.error) throw new Error(event.error.message);
  return event.data.ai_budget_cents;
}

/**
 * Throws when this run has already spent its budget. The cap is per run, so
 * an earlier run on the same event never blocks a later one (FR-MAT-3). A
 * caller that already read the cap passes it in and saves a request.
 */
export async function assertBudget(
  supabase: SupabaseClient,
  args: { eventId: string; runId: string; budgetCents?: number },
): Promise<void> {
  const [run, budgetCents] = await Promise.all([
    supabase
      .from("matching_runs")
      .select("spend_cents")
      .eq("id", args.runId)
      .single<{ spend_cents: number | string }>(),
    args.budgetCents ?? loadBudgetCents(supabase, args.eventId),
  ]);
  if (run.error) throw new Error(run.error.message);
  const spend = Number(run.data.spend_cents);
  if (spend >= budgetCents) {
    throw new BudgetExceededError(Math.ceil(spend), budgetCents);
  }
}
