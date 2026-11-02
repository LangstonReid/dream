/**
 * Personal-link validation for onboarding.
 *
 * Attendees paste whatever they have: a full LinkedIn URL, a bare domain, or
 * an Instagram handle. All three are valid. This normalises them to something
 * displayable and rejects only genuine nonsense.
 */

export interface LinkValidationResult {
  /** Normalised value to store, or null when invalid. */
  value: string | null;
  error: string | null;
}

/** `@handle`: an Instagram/X style username. */
const HANDLE = /^@[A-Za-z0-9._]{1,30}$/;

/** `example.com`, `linkedin.com/in/someone`: a domain with an optional path. */
const BARE_DOMAIN = /^[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+(\/\S*)?$/;

export function validatePersonalLink(raw: string): LinkValidationResult {
  const trimmed = raw.trim();

  if (!trimmed) {
    return {
      value: null,
      error: "Add a link so your matches can look you up.",
    };
  }

  if (HANDLE.test(trimmed)) {
    return { value: trimmed, error: null };
  }

  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const url = new URL(trimmed);
      if (!url.hostname.includes(".")) throw new Error("no tld");
      return { value: url.toString().replace(/\/$/, ""), error: null };
    } catch {
      return { value: null, error: "That does not look like a valid URL." };
    }
  }

  if (BARE_DOMAIN.test(trimmed)) {
    return { value: `https://${trimmed.replace(/\/$/, "")}`, error: null };
  }

  return {
    value: null,
    error: "Use a link (linkedin.com/in/you) or a handle (@you).",
  };
}

/** Shortened form for review screens: drops the scheme and any trailing slash. */
export function displayLink(value: string): string {
  return value.replace(/^https?:\/\//i, "").replace(/\/$/, "");
}

/**
 * An href for a shared link, or null when there is nothing to open.
 *
 * Handles are stored as typed because there is no reliable destination for a
 * bare `@name`: Instagram, X and Threads all claim it. Those stay plain text.
 * Everything else gets a scheme so the browser treats it as absolute rather
 * than as a path inside onboarding.
 */
export function linkHref(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed || HANDLE.test(trimmed)) return null;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (BARE_DOMAIN.test(trimmed)) return `https://${trimmed}`;
  return null;
}

/** `@handle`, with or without the leading @, normalised to a bare handle. */
export function normalizeHandle(raw: string): string {
  return raw.trim().replace(/^@+/, "");
}

/** A LinkedIn URL check that only complains about non-empty nonsense. */
export function validateOptionalUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  return linkHref(trimmed) ? null : "That does not look like a valid link.";
}
