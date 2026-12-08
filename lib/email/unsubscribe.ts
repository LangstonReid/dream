import { APP_URL } from "./_brand";

/**
 * Attendee opt-out link. The token is `event_attendees.unsubscribe_token`, a
 * random uuid per attendee row that is never shown anywhere else, so the link
 * cannot be guessed and does not carry the person's email address.
 */
export function unsubscribeUrl(
  token: string | null | undefined,
): string | undefined {
  if (!token) return undefined;
  return `${APP_URL}/api/email/unsubscribe?u=${encodeURIComponent(token)}`;
}

/**
 * Columns every lifecycle sender needs from `event_attendees` in addition to
 * the address. Select these together so the opt-out check and the footer link
 * come from the same row.
 */
export const ATTENDEE_EMAIL_COLUMNS =
  "id, name, email, notification_email, token, unsubscribe_token, email_opt_out_at, email_bounced_at" as const;

export interface AttendeeEmailFields {
  email: string;
  notification_email: string | null;
  unsubscribe_token: string;
  email_opt_out_at: string | null;
  email_bounced_at: string | null;
}

/** True when this attendee may receive lifecycle (non sign-in) email. */
export function canReceiveLifecycleEmail(a: {
  email_opt_out_at: string | null;
  email_bounced_at: string | null;
}): boolean {
  return !a.email_opt_out_at && !a.email_bounced_at;
}

/** True when this attendee may receive any email at all. */
export function canReceiveAnyEmail(a: {
  email_bounced_at: string | null;
}): boolean {
  return !a.email_bounced_at;
}
