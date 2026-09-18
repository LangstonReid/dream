import type { SupabaseClient } from "@supabase/supabase-js";

import { costCents } from "@/lib/ai/models";

export class BudgetExceededError extends Error {
  constructor(
    public readonly spendCents: number,
    public readonly budgetCents: number,
  ) {
    super(
      `Matching budget reached for this event (${spendCents} of ${budgetCents} cents). Contact Dream to raise it.`,
    );
    this.name = "BudgetExceededError";
  }
}

interface Usage {
  prompt_tokens?: number;
  completion_tokens?: number;
  total_tokens?: number;
}

/**
 * Record one model call against the event and return whether the event may
 * keep spending. Every OpenAI call in the matcher goes through here.
 */
export async function recordUsage(
  supabase: SupabaseClient,
  args: {
    eventId: string;
    runId: string | null;
    purpose: "embedding" | "scoring" | "verification";
    model: string;
    usage: Usage | undefined | null;
  },
): Promise<{ spendCents: number; budgetCents: number; overBudget: boolean }> {
  const input = args.usage?.prompt_tokens ?? 0;
  const output = args.usage?.completion_tokens ?? 0;
  const { data, error } = await supabase.rpc("record_ai_spend", {
    p_event_id: args.eventId,
    p_run_id: args.runId,
    p_purpose: args.purpose,
    p_model: args.model,
    p_input_tokens: input,
    p_output_tokens: output,
    p_cost_cents: costCents(args.model, input, output),
  });
  if (error) throw new Error(error.message);
  const row = data?.[0];
  const spendCents = row?.spend_cents ?? 0;
  const budgetCents = row?.budget_cents ?? 0;
  return { spendCents, budgetCents, overBudget: spendCents >= budgetCents };
}

/** Throws when the event has already reached its budget. */
export async function assertBudget(
  supabase: SupabaseClient,
  eventId: string,
): Promise<void> {
  const { data, error } = await supabase
    .from("events")
    .select("ai_spend_cents, ai_budget_cents")
    .eq("id", eventId)
    .single<{ ai_spend_cents: number; ai_budget_cents: number }>();
  if (error) throw new Error(error.message);
  if (data.ai_spend_cents >= data.ai_budget_cents) {
    throw new BudgetExceededError(data.ai_spend_cents, data.ai_budget_cents);
  }
}
