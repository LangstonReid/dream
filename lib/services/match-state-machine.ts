import type { MatchStatus } from "@/types/database";

/**
 * Match lifecycle state machine.
 *
 * pending  ──▶ notified ──▶ accepted ──▶ unlocked
 *                     └──▶ declined
 * [any state] ──▶ deleted
 *
 * Notes:
 * - notified → notified is intentional (re-notification keeps the state but bumps notified_at).
 *   The 24-hour rate limit lives in the API route (depends on email_log), not here.
 * - accepted → unlocked happens when the second person accepts. Contact
 *   details are shared only when both accepted_by_a_at and accepted_by_b_at
 *   are set (see the respond route).
 */
export const MATCH_TRANSITIONS: Record<
  MatchStatus,
  ReadonlySet<MatchStatus>
> = {
  pending: new Set<MatchStatus>(["notified", "deleted"]),
  notified: new Set<MatchStatus>([
    "accepted",
    "declined",
    "notified",
    "deleted",
  ]),
  accepted: new Set<MatchStatus>(["unlocked", "deleted"]),
  unlocked: new Set<MatchStatus>(["deleted"]),
  declined: new Set<MatchStatus>(["deleted"]),
  deleted: new Set<MatchStatus>([]),
};

export function canTransition(from: MatchStatus, to: MatchStatus): boolean {
  return MATCH_TRANSITIONS[from]?.has(to) ?? false;
}

export const MATCH_STATE_MESSAGES = {
  invalidTransition: "This action is not allowed for the current match status.",
  rateLimited:
    "Re-notification is rate-limited to once every 24 hours. Please try again later.",
  notificationSent:
    "Notification accepted by the mail server. Inbox delivery is not confirmed.",
  notificationResent:
    "Notification resent and accepted by the mail server. Inbox delivery is not confirmed.",
  matchAccepted:
    "You are both in. Contact details are now visible on your dashboard.",
  waitingForOther:
    "Accepted. Contact details are shared once the other person accepts too.",
  matchDeclined: "You have declined this match.",
  matchDeleted: "Match has been deleted and both attendees have been notified.",
  archiveBlocked:
    "This event has been archived and is no longer accepting new matches or registrations.",
  eventArchived:
    "Event has been archived. It is now read-only and no new activity will be accepted.",
} as const;

export const MATCH_NOTIFICATION_RATE_LIMIT_MS = 24 * 60 * 60 * 1000;
