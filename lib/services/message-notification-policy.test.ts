import assert from "node:assert/strict";
import { test } from "vitest";

import {
  ACTIVE_THREAD_SUPPRESSION_MS,
  shouldSendMessageNotification,
} from "./message-notification-policy";

const messageCreatedAt = "2026-07-28T10:00:00.000Z";
const now = new Date("2026-07-28T10:05:00.000Z");

function eligible(
  overrides: Partial<Parameters<typeof shouldSendMessageNotification>[0]> = {},
) {
  return shouldSendMessageNotification({
    matchStatus: "unlocked",
    senderAttendeeId: "sender",
    recipientAttendeeId: "recipient",
    messageCreatedAt,
    recipientLastReadAt: null,
    priorNotificationLastSentAt: null,
    now,
    ...overrides,
  });
}

test("message notification policy", () => {
  assert.equal(eligible(), true, "first unread message is eligible");

  assert.equal(
    eligible({
      priorNotificationLastSentAt: "2026-07-28T10:01:00.000Z",
    }),
    false,
    "later unread messages stay quiet until the recipient reads",
  );

  assert.equal(
    eligible({
      recipientLastReadAt: "2026-07-28T10:03:00.000Z",
    }),
    false,
    "messages already covered by the recipient read timestamp are suppressed",
  );

  assert.equal(
    eligible({
      recipientLastReadAt: new Date(
        now.getTime() - ACTIVE_THREAD_SUPPRESSION_MS + 1,
      ).toISOString(),
    }),
    false,
    "recent recipient activity suppresses active-thread notifications",
  );

  assert.equal(
    eligible({
      recipientLastReadAt: "2026-07-28T09:59:00.000Z",
      priorNotificationLastSentAt: "2026-07-28T09:58:00.000Z",
    }),
    true,
    "reading after the prior notification resets eligibility",
  );

  assert.equal(
    eligible({ senderAttendeeId: "same", recipientAttendeeId: "same" }),
    false,
    "sender never receives an email for their own message",
  );

  assert.equal(
    eligible({ matchStatus: "notified" }),
    false,
    "non-unlocked matches are not eligible",
  );
});
