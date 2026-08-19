interface ReadReceiptMessage {
  id: string;
  senderKind: "dream" | "attendee";
  senderAttendeeId: string | null;
}

interface ShouldMarkConversationReadInput {
  messages: ReadReceiptMessage[];
  viewerAttendeeId: string | null;
  selectedMatchId: string | null;
  targetMatchId: string;
  documentVisible: boolean;
  windowFocused: boolean;
  latestMessageVisible: boolean;
  alreadyReadMessageId: string | null;
}

interface ShouldRefreshMessagesAfterActivityChangeInput {
  hasSelectedConversation: boolean;
  wasActive: boolean;
  isActive: boolean;
}

export function latestUnreadIncomingMessageId({
  messages,
  viewerAttendeeId,
  alreadyReadMessageId,
}: Pick<
  ShouldMarkConversationReadInput,
  "messages" | "viewerAttendeeId" | "alreadyReadMessageId"
>): string | null {
  if (!viewerAttendeeId) return null;

  const latestIncoming = [...messages]
    .reverse()
    .find(
      (message) =>
        message.senderKind === "attendee" &&
        message.senderAttendeeId !== viewerAttendeeId,
    );

  if (!latestIncoming || latestIncoming.id === alreadyReadMessageId) {
    return null;
  }

  return latestIncoming.id;
}

export function shouldMarkConversationRead({
  messages,
  viewerAttendeeId,
  selectedMatchId,
  targetMatchId,
  documentVisible,
  windowFocused,
  latestMessageVisible,
  alreadyReadMessageId,
}: ShouldMarkConversationReadInput): boolean {
  if (selectedMatchId !== targetMatchId) return false;
  if (!documentVisible || !windowFocused || !latestMessageVisible) return false;

  return (
    latestUnreadIncomingMessageId({
      messages,
      viewerAttendeeId,
      alreadyReadMessageId,
    }) !== null
  );
}

export function shouldRefreshMessagesAfterActivityChange({
  hasSelectedConversation,
  wasActive,
  isActive,
}: ShouldRefreshMessagesAfterActivityChangeInput): boolean {
  return hasSelectedConversation && !wasActive && isActive;
}
