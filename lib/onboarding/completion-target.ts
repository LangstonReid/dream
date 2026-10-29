/**
 * Where the button on the completion screen goes.
 *
 * Two things decide it: whether finishing signed the attendee in, and the
 * destination the organizer chose. Someone who is not signed in always goes
 * to "check your email", because the link we sent is what proves their
 * address, and an organizer's page must not be a way around that.
 */

import type { DestinationKind } from "@/lib/organizer/setup-defaults";

export interface CompletionTarget {
  href: string;
  /** A page outside Dream, opened with a full navigation. */
  external: boolean;
}

export function completionTarget(input: {
  destination: { kind: DestinationKind; url: string | null };
  signedIn: boolean;
  /** Where the server says Home is. */
  next: string | null;
  accountEmail: string | null;
}): CompletionTarget | null {
  const { destination, signedIn, next, accountEmail } = input;
  const home = next && next.startsWith("/") ? next : "/home";

  if (!signedIn) {
    return {
      href: accountEmail
        ? `/sign-in/check-email?email=${encodeURIComponent(accountEmail)}&variant=public_join`
        : "/sign-in",
      external: false,
    };
  }

  switch (destination.kind) {
    case "none":
      return null;
    case "event":
    case "calendar": {
      // Only a web link the organizer typed. Anything else falls back to Home
      // so a bad saved value never strands the attendee.
      try {
        const url = new URL(destination.url ?? "");
        if (url.protocol === "https:")
          return { href: url.href, external: true };
      } catch {
        // Not a link.
      }
      return { href: home, external: false };
    }
    default:
      return { href: home, external: false };
  }
}
