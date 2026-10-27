/**
 * A link an attendee wrote about themselves, made safe to put in an `href`.
 *
 * Only http and https pass. `javascript:` and other schemes would run script
 * when an organizer clicks, so they come back as null. A bare domain gets
 * https.
 */
export function safeHref(value: string | null | undefined): string | null {
  const raw = value?.trim();
  if (!raw) return null;
  try {
    const url = new URL(
      /^[a-z][a-z0-9+.-]*:/i.test(raw) ? raw : `https://${raw}`,
    );
    return url.protocol === "http:" || url.protocol === "https:"
      ? url.toString()
      : null;
  } catch {
    return null;
  }
}
