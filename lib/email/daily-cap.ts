/**
 * Daily sending cap (FR-EML-2, NFR-5: nothing is sent over the daily limit).
 *
 * The cap is the client's Resend plan limit, set with `EMAIL_DAILY_CAP`. When
 * it is not set there is no cap, so behaviour is unchanged until the client
 * says which tier they run.
 *
 * `createDailyCap` reads today's count once, then counts locally, so a bulk
 * send of 300 does one query and not 300.
 */

export const CAP_REACHED_CODE = "daily_cap_reached";

export interface DailyCap {
  /** True when this send fits under the cap, and reserves its place. */
  tryReserve(): Promise<boolean>;
}

export function parseDailyCap(raw: string | undefined): number | null {
  if (!raw) return null;
  const n = Number.parseInt(raw, 10);
  return Number.isFinite(n) && n > 0 ? n : null;
}

export function createDailyCap(opts: {
  cap: number | null;
  loadSentToday: () => Promise<number>;
}): DailyCap {
  let used: number | null = null;
  return {
    async tryReserve() {
      if (opts.cap === null) return true;
      if (used === null) used = await opts.loadSentToday();
      if (used >= opts.cap) return false;
      used += 1;
      return true;
    },
  };
}

/** Start of the current UTC day, which is when Resend's daily count resets. */
export function utcDayStart(now: Date = new Date()): string {
  return new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
  ).toISOString();
}
