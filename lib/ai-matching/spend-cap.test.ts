import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/** The last migration that sets the default for events.ai_budget_cents. */
function latestBudgetDefault(): number {
  const dir = join(process.cwd(), "supabase/migrations");
  let value = Number.NaN;
  for (const file of readdirSync(dir).sort()) {
    const sql = readFileSync(join(dir, file), "utf8");
    const set = sql.match(/ai_budget_cents\s+SET\s+DEFAULT\s+(\d+)/i);
    const added = sql.match(
      /ai_budget_cents\s+INTEGER\s+NOT\s+NULL\s+DEFAULT\s+(\d+)/i,
    );
    const hit = set ?? added;
    if (hit) value = Number(hit[1]);
  }
  return value;
}

describe("matching spend cap", () => {
  it("defaults to $200 per run", () => {
    expect(latestBudgetDefault()).toBe(20000);
  });
});
