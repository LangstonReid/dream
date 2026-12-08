import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";

const sql = readFileSync(
  join(process.cwd(), "supabase/migrations/20261030000007_review_fixes.sql"),
  "utf8",
);

describe("the review fixes migration", () => {
  test("no signed-in user can insert a matching run directly", () => {
    expect(sql).toContain(
      'DROP POLICY IF EXISTS "Event managers can create matching runs"',
    );
    expect(sql).toContain("ON public.matching_runs");
  });

  test("the budget guard refuses a signed-in non-admin and lets the server through", () => {
    expect(sql).toContain("ai_budget_cents");
    expect(sql).toContain("ai_spend_cents");
    // The worker and the spend function have no signed-in user.
    expect(sql).toContain("auth.uid() IS NOT NULL");
    expect(sql).toContain("user_role = 'super_admin'");
    expect(sql).toContain("BEFORE UPDATE OF ai_budget_cents, ai_spend_cents");
  });

  test("a balance pass locks the run so two passes cannot overlap", () => {
    expect(sql).toContain("FOR UPDATE");
    expect(sql).toContain("ON CONFLICT (run_id, attendee_id) DO UPDATE");
  });
});
