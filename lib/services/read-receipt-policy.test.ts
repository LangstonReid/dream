import { describe, expect, test } from "vitest";

import {
  latestUnreadIncomingMessageId,
  shouldMarkConversationRead,
  shouldRefreshMessagesAfterActivityChange,
} from "./read-receipt-policy";

const messages = [
  { id: "m1", senderKind: "attendee" as const, senderAttendeeId: "them" },
  { id: "m2", senderKind: "attendee" as const, senderAttendeeId: "me" },
  { id: "m3", senderKind: "dream" as const, senderAttendeeId: null },
  { id: "m4", senderKind: "attendee" as const, senderAttendeeId: "them" },
];

const base = {
  messages,
  viewerAttendeeId: "me",
  selectedMatchId: "match-1",
  targetMatchId: "match-1",
  documentVisible: true,
  windowFocused: true,
  latestMessageVisible: true,
  alreadyReadMessageId: null,
};

describe("latestUnreadIncomingMessageId", () => {
  test("returns the newest message from the other person", () => {
    expect(
      latestUnreadIncomingMessageId({
        messages,
        viewerAttendeeId: "me",
        alreadyReadMessageId: null,
      }),
    ).toBe("m4");
  });

  test("ignores system messages and the viewer's own messages", () => {
    expect(
      latestUnreadIncomingMessageId({
        messages: messages.slice(1, 3),
        viewerAttendeeId: "me",
        alreadyReadMessageId: null,
      }),
    ).toBeNull();
  });

  test("returns null when the newest incoming message is already read", () => {
    expect(
      latestUnreadIncomingMessageId({
        messages,
        viewerAttendeeId: "me",
        alreadyReadMessageId: "m4",
      }),
    ).toBeNull();
  });

  test("returns null without a viewer", () => {
    expect(
      latestUnreadIncomingMessageId({
        messages,
        viewerAttendeeId: null,
        alreadyReadMessageId: null,
      }),
    ).toBeNull();
  });
});

describe("shouldMarkConversationRead", () => {
  test("marks read when the thread is open, visible, focused, and has new incoming text", () => {
    expect(shouldMarkConversationRead(base)).toBe(true);
  });

  test("never marks a conversation that is not the selected one", () => {
    expect(
      shouldMarkConversationRead({ ...base, selectedMatchId: "other" }),
    ).toBe(false);
  });

  test("requires the tab to be visible and focused and the latest message on screen", () => {
    expect(
      shouldMarkConversationRead({ ...base, documentVisible: false }),
    ).toBe(false);
    expect(shouldMarkConversationRead({ ...base, windowFocused: false })).toBe(
      false,
    );
    expect(
      shouldMarkConversationRead({ ...base, latestMessageVisible: false }),
    ).toBe(false);
  });

  test("does nothing when already read", () => {
    expect(
      shouldMarkConversationRead({ ...base, alreadyReadMessageId: "m4" }),
    ).toBe(false);
  });
});

describe("shouldRefreshMessagesAfterActivityChange", () => {
  test("refreshes only on the inactive to active edge with a thread open", () => {
    expect(
      shouldRefreshMessagesAfterActivityChange({
        hasSelectedConversation: true,
        wasActive: false,
        isActive: true,
      }),
    ).toBe(true);
    expect(
      shouldRefreshMessagesAfterActivityChange({
        hasSelectedConversation: true,
        wasActive: true,
        isActive: true,
      }),
    ).toBe(false);
    expect(
      shouldRefreshMessagesAfterActivityChange({
        hasSelectedConversation: false,
        wasActive: false,
        isActive: true,
      }),
    ).toBe(false);
  });
});
