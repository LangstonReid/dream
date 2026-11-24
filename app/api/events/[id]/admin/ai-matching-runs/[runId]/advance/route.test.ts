import { beforeEach, describe, expect, test, vi } from "vitest";

const advanceMatchingRun = vi.fn();

vi.mock("next/headers", () => ({ cookies: () => ({}) }));
vi.mock("@/lib/ai-matching/auth", () => ({
  authorizeMatchingManager: async () => ({ ok: true }),
}));
vi.mock("@/lib/ai-matching/worker", () => ({
  advanceMatchingRun: (...args: unknown[]) => advanceMatchingRun(...args),
}));
vi.mock("@/lib/services", () => ({
  matchingRunsService: {
    getRun: async () => ({ data: { id: "run-1" }, error: null }),
  },
}));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => ({}) }));
vi.mock("@/lib/supabase/server", () => ({ createClient: () => ({}) }));

import { MATCHING_REQUEST_BUDGET_MS } from "@/lib/ai-matching/core";
import { POST } from "./route";

describe("advancing a run from the page", () => {
  beforeEach(() => {
    advanceMatchingRun.mockReset();
    advanceMatchingRun.mockResolvedValue({ id: "run-1", status: "scoring" });
  });

  test("the request works for a time budget, so scoring is not one round per call", async () => {
    const response = await POST({} as never, {
      params: Promise.resolve({ id: "event-1", runId: "run-1" }),
    });
    expect(response.status).toBe(200);
    expect(advanceMatchingRun).toHaveBeenCalledTimes(1);
    const options = advanceMatchingRun.mock.calls[0][3] as {
      timeBudgetMs: number;
    };
    expect(options.timeBudgetMs).toBe(MATCHING_REQUEST_BUDGET_MS);
    expect(options.timeBudgetMs).toBeGreaterThan(60_000);
  });

  test("the budget leaves room inside the 300 second function limit on Vercel", () => {
    if (process.env.MATCHING_SERVER_MODE !== "true") {
      expect(MATCHING_REQUEST_BUDGET_MS).toBeLessThanOrEqual(240_000);
    }
  });
});
