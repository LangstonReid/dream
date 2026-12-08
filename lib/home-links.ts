/**
 * Where Home links lead. The real Home lives at `/home`; the read-only demo
 * reuses the same pages under another base. These are plain functions so
 * server pages and client components can both use them.
 */

/**
 * Where an event card or entry group leads. The demo has no single-event
 * page, so it opens that event's matches instead.
 */
export function eventHref(
  base: string,
  demo: boolean,
  eventId: string,
): string {
  return demo
    ? `${base}/matches?event=${eventId}`
    : `${base}/events/${eventId}`;
}

/** Where one match leads. Same rule as `eventHref`. */
export function matchHref(
  base: string,
  demo: boolean,
  match: { id: string; eventId: string },
): string {
  return demo
    ? `${base}/matches?event=${match.eventId}`
    : `${base}/events/${match.eventId}?tab=matches&match=${match.id}`;
}
