import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

const adminCalls: string[] = [];
let sentToday = 0;

// The count must be read with the admin client: the caller's own client can
// only see that caller's rows, which undercounts the account's day.
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: (table: string) => {
      adminCalls.push(table);
      const chain = {
        select: () => chain,
        in: () => chain,
        gte: async () => ({ count: sentToday }),
      };
      return chain;
    },
  }),
}));

import { emailSendLimits } from "@/lib/copy/email";
import { runAsBulk } from "./_transport";
import { dailySlotsLeft, reserveDailySlot } from "./bulk-cap";

describe("reserveDailySlot", () => {
  beforeEach(() => {
    adminCalls.length = 0;
    sentToday = 0;
    process.env.EMAIL_DAILY_CAP = "3";
  });
  afterEach(() => {
    delete process.env.EMAIL_DAILY_CAP;
  });

  test("outside a bulk run it always says yes and reads nothing", async () => {
    sentToday = 999;
    expect(await reserveDailySlot()).toBe(true);
    expect(adminCalls).toHaveLength(0);
  });

  test("inside a bulk run it counts what already went out today", async () => {
    sentToday = 2;
    const results = await runAsBulk(async () => [
      await reserveDailySlot(),
      await reserveDailySlot(),
      await reserveDailySlot(),
    ]);
    expect(results).toEqual([true, false, false]);
    // One read for the whole run, from the admin client.
    expect(adminCalls).toEqual(["email_log"]);
  });

  test("with no cap set every bulk send fits", async () => {
    delete process.env.EMAIL_DAILY_CAP;
    sentToday = 999999;
    const ok = await runAsBulk(() => reserveDailySlot());
    expect(ok).toBe(true);
  });
});

describe("dailySlotsLeft", () => {
  beforeEach(() => {
    sentToday = 0;
    process.env.EMAIL_DAILY_CAP = "10";
  });
  afterEach(() => {
    delete process.env.EMAIL_DAILY_CAP;
  });

  test("is null when there is no cap", async () => {
    delete process.env.EMAIL_DAILY_CAP;
    expect(await dailySlotsLeft()).toBeNull();
  });

  test("is what is left under the cap", async () => {
    sentToday = 7;
    expect(await dailySlotsLeft()).toBe(3);
  });

  test("never goes below zero", async () => {
    sentToday = 50;
    expect(await dailySlotsLeft()).toBe(0);
  });
});

describe("invitesNotSent", () => {
  test("says how many went and how many did not", () => {
    expect(emailSendLimits.invitesNotSent(2, 3)).toBe(
      "2 invites sent, 3 not sent because the daily email limit was reached. Send those again tomorrow.",
    );
    expect(emailSendLimits.invitesNotSent(0, 1)).toBe(
      "0 invites sent, 1 not sent because the daily email limit was reached. Send it again tomorrow.",
    );
  });
});
