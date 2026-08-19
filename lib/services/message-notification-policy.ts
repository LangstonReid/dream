import type { MatchStatus } from "../../types/entities";

export const ACTIVE_THREAD_SUPPRESSION_MS = 60 * 1000;

interface ShouldSendMessageNotificationInput {
  matchStatus: MatchStatus;
  senderAttendeeId: string | null;
  recipientAttendeeId: string | null;
  messageCreatedAt: string;
  recipientLastReadAt: string | null;
  priorNotificationLastSentAt: string | null;
  now?: Date;
}

function time(value: string | null): number | null {
  if (!value) return null;
  const parsed = new Date(value).getTime();
  return Number.isNaN(parsed) ? null : parsed;
}

export function shouldSendMessageNotification({
  matchStatus,
  senderAttendeeId,
  recipientAttendeeId,
  messageCreatedAt,
  recipientLastReadAt,
  priorNotificationLastSentAt,
  now = new Date(),
}: ShouldSendMessageNotificationInput): boolean {
  if (matchStatus !== "unlocked") return false;
  if (!senderAttendeeId || !recipientAttendeeId) return false;
  if (senderAttendeeId === recipientAttendeeId) return false;

  const messageTime = time(messageCreatedAt);
  if (messageTime === null) return false;

  const readTime = time(recipientLastReadAt);
  if (readTime !== null) {
    if (readTime >= messageTime) return false;
    if (now.getTime() - readTime < ACTIVE_THREAD_SUPPRESSION_MS) return false;
  }

  const priorNotificationTime = time(priorNotificationLastSentAt);
  if (priorNotificationTime === null) return true;
  if (readTime === null) return false;

  return readTime > priorNotificationTime;
}
