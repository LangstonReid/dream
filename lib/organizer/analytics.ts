/**
 * Organizer dashboard analytics.
 *
 * Call sites are kept so a collector can be added in one place. This build has
 * no collector endpoint, so nothing is sent: a request to a route that does
 * not exist would only add a 404 to every click.
 */

export type OrganizerEvent =
  | "org.suggestion_accepted"
  | "org.suggestion_skipped"
  | "org.suggestion_undo"
  | "org.invite_link_copied"
  | "org.setup_saved"
  | "org.attendee_reinvited"
  | "org.attendee_link_sent"
  | "org.attendee_removed"
  | "org.activity_filter"
  | "org.appearance_changed"
  | "setup.opened"
  | "setup.field_changed"
  | "setup.reset"
  | "setup.saved"
  | "setup.preview_screen"
  | "setup.contrast_fix_applied"
  | "setup.logo_palette_applied";

export function trackOrg(
  _event: OrganizerEvent,
  _payload: Record<string, unknown> = {},
): void {}
