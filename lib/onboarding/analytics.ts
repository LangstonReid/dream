/**
 * Onboarding analytics.
 *
 * Events are named `surface.action` to match the rest of the onboarding
 * instrumentation. They post to the attendee-activity endpoint, which in this
 * build is answered by the mock API: nothing is stored, but the call shape is
 * the real one, so swapping in a live collector is a one-line change here.
 *
 * Fire-and-forget by design. Analytics must never block or break a screen.
 */

export type OnboardingEvent =
  | "welcome.viewed"
  | "welcome.join_clicked"
  | "welcome.reply_clicked"
  | "welcome.skipped"
  /** Strings plucked on the welcome harp this visit, sent once on Join. */
  | "welcome.harp.plucked"
  | "welcome.harp.phrase_hovered"
  | "welcome.harp.category_clicked"
  /** Pointer time inside the harp, sent on Join or when the page is left. */
  | "welcome.harp.seconds_engaged"
  /** Which fork answer resolved a multi-key chip. */
  | "onboarding.fork_selected"
  /** The free line was used, and what the classifier made of it. */
  | "onboarding.freeline_used"
  /** A ghosted example value was kept as-is: the chip did the thinking. */
  | "onboarding.ghost_slot_kept"
  /** Someone tried to submit the shipped example verbatim. */
  | "onboarding.example_block_hit"
  /** A suggested give was offered, and whether it was taken. */
  | "onboarding.give_suggestion"
  /** The inferred done-when was confirmed, edited or not. */
  | "onboarding.done_when_confirmed";

export function track(
  event: OnboardingEvent,
  eventId: string,
  payload: Record<string, unknown> = {},
): void {
  if (typeof window === "undefined") return;
  void fetch(`/api/event/${eventId}/attendee-activity`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: event, metadata: payload }),
    keepalive: true,
  }).catch(() => {
    // Losing an analytics ping is never worth surfacing to the attendee.
  });
}
