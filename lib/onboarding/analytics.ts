/**
 * Onboarding analytics.
 *
 * Events are named `surface.action`. There is no collector for them yet: the
 * attendee-activity endpoint only accepts the four actions its feed shows and
 * answers the rest with a 400, so sending these would only add failing
 * requests to every screen. The call sites and names are kept so a collector
 * can be wired in by changing `track` alone.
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
  _event: OnboardingEvent,
  _eventId: string,
  _payload: Record<string, unknown> = {},
): void {
  // Intentionally empty. See the note above.
}
