/**
 * The organizer demo ("Try demo" on the landing page).
 *
 * It is not an account. "Try demo" sets a plain cookie. While the cookie is
 * set, the proxy answers every `/api/*` request itself from the sample data in
 * `organizer-data.ts` and never reaches a real route. So the demo has no
 * session, reads no database row, and cannot send email, call OpenAI or touch
 * storage: nothing real is on the other end. The cookie grants nothing; someone
 * who sets it by hand sees the same sample data and nothing else.
 *
 * Everything here is safe to import from the proxy, the browser and the server.
 * Keep it free of imports that reach Supabase, OpenAI, email or Stripe: a test
 * checks this.
 */

export const DEMO_COOKIE = "dream_demo";
/** Who the demo shows as signed in. Not a session: nothing is looked up. */
export const DEMO_ORGANIZER_ID = "demo-organizer";
export const DEMO_MESSAGE = "This is a demo. Nothing was changed.";

/** How long a demo visit lasts. */
export const DEMO_MAX_AGE_S = 60 * 60;

/** The demo is off unless NEXT_PUBLIC_DEMO_ENABLED is "true". */
export function demoEnabled(): boolean {
  return process.env.NEXT_PUBLIC_DEMO_ENABLED === "true";
}

export function isDemoCookie(value: string | undefined | null): boolean {
  return value === "1";
}

/** What the browser sets to start the demo. */
export function startDemoCookie(): string {
  const secure =
    typeof location !== "undefined" && location.protocol === "https:"
      ? "; secure"
      : "";
  return `${DEMO_COOKIE}=1; path=/; max-age=${DEMO_MAX_AGE_S}; samesite=lax${secure}`;
}

/**
 * Pages where someone signs in or joins. Opening one ends the demo, so a
 * visitor who tried it and comes back to sign in is never held in it.
 */
export const SIGN_IN_PAGES = [
  "/sign-in",
  "/login",
  "/register",
  "/join",
  "/set-password",
  "/forgot-password",
  "/reset-password",
];

/** What the browser sets to leave it. */
export function endDemoCookie(): string {
  return `${DEMO_COOKIE}=; path=/; max-age=0; samesite=lax`;
}

/** True in the browser while the demo cookie is set. */
export function inBrowserDemo(): boolean {
  if (typeof document === "undefined") return false;
  return document.cookie
    .split("; ")
    .some((part) => part === `${DEMO_COOKIE}=1`);
}
