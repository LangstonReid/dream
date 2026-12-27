/**
 * Which events an organizer opened most recently, kept in this browser so the
 * event switcher can list them last-opened first. Browser storage can be
 * missing or throw, so every read and write is guarded and falls back to an
 * empty history.
 */

const KEY = "dream_recent_events";
/** How many events the history remembers. */
const LIMIT = 50;

export type RecentEvents = Record<string, number>;

export function readRecentEvents(): RecentEvents {
  try {
    const raw = window.localStorage.getItem(KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : {};
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed))
      return {};
    const out: RecentEvents = {};
    for (const [id, at] of Object.entries(parsed)) {
      if (typeof at === "number" && Number.isFinite(at)) out[id] = at;
    }
    return out;
  } catch {
    return {};
  }
}

/** Notes that an event was opened now and returns the updated history. */
export function markEventOpened(
  eventId: string,
  now: number = Date.now(),
): RecentEvents {
  const next = { ...readRecentEvents(), [eventId]: now };
  const trimmed = Object.fromEntries(
    Object.entries(next)
      .sort((a, b) => b[1] - a[1])
      .slice(0, LIMIT),
  );
  try {
    window.localStorage.setItem(KEY, JSON.stringify(trimmed));
  } catch {
    // Storage is unavailable; the order still holds for this visit.
  }
  return trimmed;
}

/**
 * Last opened first. Events never opened in this browser follow, newest
 * created first.
 */
export function sortByRecent<T extends { id: string; createdAt: string }>(
  events: T[],
  recent: RecentEvents,
): T[] {
  return [...events].sort((a, b) => {
    const ra = recent[a.id];
    const rb = recent[b.id];
    if (ra !== undefined && rb !== undefined) return rb - ra;
    if (ra !== undefined) return -1;
    if (rb !== undefined) return 1;
    return Date.parse(b.createdAt) - Date.parse(a.createdAt);
  });
}
