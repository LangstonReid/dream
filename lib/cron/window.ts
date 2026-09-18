/** How far back the post-event crons look. Events older than this are done. */
export const CRON_LOOKBACK_DAYS = 14;

/** ISO timestamp of the start of the look-back window. */
export function CRON_LOOKBACK_START(): string {
  return new Date(
    Date.now() - CRON_LOOKBACK_DAYS * 24 * 60 * 60 * 1000,
  ).toISOString();
}
