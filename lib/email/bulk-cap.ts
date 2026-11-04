import { createAdminClient } from "@/lib/supabase/admin";
import { SENT_STATUSES } from "@/types/entities";
import { bulkRunState } from "./_transport";
import {
  createDailyCap,
  type DailyCap,
  parseDailyCap,
  utcDayStart,
} from "./daily-cap";

/**
 * Takes one place under today's sending cap for a bulk send, or says there is
 * none left (NFR-5: nothing goes out over the daily limit).
 *
 * Every bulk path asks here before it sends: the invite and reminder routes
 * through `orchestrateEmailSend`, and the follow-up route and the reach-out
 * cron directly. Outside a bulk run there is no cap and it always says yes, so
 * a sign-in link is never held back.
 *
 * Today's count comes from the admin client on purpose. The caller's own
 * client can only read that person's rows, and the provider's limit counts
 * every email the account sent: other organizers, crons, sign-in links.
 */
async function countSentToday(): Promise<number> {
  const { count } = await createAdminClient()
    .from("email_log")
    .select("id", { count: "exact", head: true })
    .in("status", SENT_STATUSES)
    .gte("sent_at", utcDayStart());
  return count ?? 0;
}

/**
 * How many more emails fit under today's cap, or null when no cap is set.
 * Lets a request tell the person up front how many of their sends will go out
 * today, instead of saying "sent" and leaving the rest to the log.
 */
export async function dailySlotsLeft(): Promise<number | null> {
  const cap = parseDailyCap(process.env.EMAIL_DAILY_CAP);
  if (cap === null) return null;
  return Math.max(0, cap - (await countSentToday()));
}

export async function reserveDailySlot(): Promise<boolean> {
  const state = bulkRunState();
  if (!state) return true;

  let cap = state.get("dailyCap") as DailyCap | undefined;
  if (!cap) {
    cap = createDailyCap({
      cap: parseDailyCap(process.env.EMAIL_DAILY_CAP),
      loadSentToday: countSentToday,
    });
    state.set("dailyCap", cap);
  }
  return cap.tryReserve();
}
