/**
 * Who an event says is hosting it. One rule for every screen and email, so the
 * name an organizer sees on the account page is the one attendees get.
 *
 * The first one that is not blank wins: the event's own host name, then the
 * host name on the organizer's profile, then their name. Callers add their own
 * last resort (an email address, "the team").
 */
export function resolveHostName(
  ...candidates: Array<string | null | undefined>
): string | null {
  for (const candidate of candidates) {
    const trimmed = candidate?.trim();
    if (trimmed) return trimmed;
  }
  return null;
}
