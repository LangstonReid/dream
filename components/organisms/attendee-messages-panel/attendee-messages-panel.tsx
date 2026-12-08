"use client";

import type { RealtimeChannel } from "@supabase/supabase-js";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import {
  ArrowLeft,
  CheckCheck,
  ChevronDown,
  Eye,
  MessageSquare,
  Search,
  Send,
  Users,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { Avatar } from "@/components/atoms/avatar";
import type { AttendeeMatchView } from "@/components/organisms/attendee-matches-list/attendee-matches-list";
import { queryKeys } from "@/lib/query-keys";
import {
  latestUnreadIncomingMessageId,
  shouldMarkConversationRead,
  shouldRefreshMessagesAfterActivityChange,
} from "@/lib/services/read-receipt-policy";
import { createClient } from "@/lib/supabase/client";
import type { ApiResponse } from "@/types";

interface NewMessageEvent {
  matchId: string;
  messageId?: string;
  body?: string;
  createdAt?: string;
  senderAttendeeId?: string;
}

interface AttendeeMessagesPanelProps {
  eventId: string;
  token: string;
  currentName: string;
  currentEmail: string;
  currentPhotoUrl: string | null;
  matches: AttendeeMatchView[];
  initialMatchId: string | null;
  onUnreadCountChange?: (count: number) => void;
  messageListenerRef?: React.MutableRefObject<
    ((data: NewMessageEvent) => void) | null
  >;
  pendingMessages?: NewMessageEvent[];
  onPendingMessagesProcessed?: () => void;
}

interface MatchMessageDto {
  id: string;
  conversationId: string;
  matchId: string;
  senderKind: "dream" | "attendee";
  senderAttendeeId: string | null;
  body: string;
  createdAt: string;
  readAt: string | null;
}

interface MatchMessagesResult {
  conversation: {
    id: string;
    matchId: string;
    realtimeChannelKey: string;
  };
  viewerAttendeeId: string;
  messages: MatchMessageDto[];
}

interface MessageConversation {
  key: string;
  matchId: string;
  otherName: string;
  otherEmail: string;
  otherPhotoUrl: string | null;
  otherOccupation: string | null;
  role: "giver" | "receiver";
  createdAt: string;
  topic: string;
  matchReason: string | null;
  dreamText: string | null;
  giveText: string | null;
  latestMessageBody: string | null;
  latestMessageAt: string | null;
  latestMessageSenderId: string | null;
  unreadCount: number;
  realtimeChannelKey: string | null;
}

type SortMode = "recent" | "oldest";

const MAX_MESSAGE_LENGTH = 2000;
const PENDING_MESSAGE_PREFIX = "pending-";

function mergeServerMessages(
  currentMessages: MatchMessageDto[],
  serverMessages: MatchMessageDto[],
  matchId: string,
): MatchMessageDto[] {
  const pendingMessages = currentMessages.filter((message) => {
    if (
      message.matchId !== matchId ||
      !message.id.startsWith(PENDING_MESSAGE_PREFIX)
    ) {
      return false;
    }

    const pendingCreatedAt = new Date(message.createdAt).getTime();
    return !serverMessages.some(
      (serverMessage) =>
        serverMessage.senderKind === "attendee" &&
        serverMessage.senderAttendeeId === message.senderAttendeeId &&
        serverMessage.body === message.body &&
        new Date(serverMessage.createdAt).getTime() >= pendingCreatedAt - 1000,
    );
  });

  return orderMessages([...serverMessages, ...pendingMessages]);
}

function orderMessages(messages: MatchMessageDto[]): MatchMessageDto[] {
  return [...messages].sort((a, b) => {
    if (a.senderKind !== b.senderKind) {
      return a.senderKind === "dream" ? -1 : 1;
    }

    return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
  });
}

export function AttendeeMessagesPanel({
  eventId,
  token,
  currentName,
  currentEmail,
  currentPhotoUrl,
  matches,
  initialMatchId,
  onUnreadCountChange,
  messageListenerRef,
  pendingMessages,
  onPendingMessagesProcessed,
}: AttendeeMessagesPanelProps): React.ReactElement {
  const conversations = useMemo(() => buildConversations(matches), [matches]);
  const [selectedMatchId, setSelectedMatchId] = useState<string | null>(
    initialMatchId,
  );
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<SortMode>("recent");
  // Arriving from a link to one conversation (the Messages page) opens that
  // chat straight away on a phone, rather than the list with it highlighted.
  const [mobileShowChat, setMobileShowChat] = useState(Boolean(initialMatchId));
  const [messages, setMessages] = useState<MatchMessageDto[]>([]);
  const [viewerAttendeeId, setViewerAttendeeId] = useState<string | null>(null);
  const [channelKey, setChannelKey] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [readMatchIds, setReadMatchIds] = useState<Set<string>>(new Set());
  const [realtimeUnreadCounts, setRealtimeUnreadCounts] = useState<
    Record<string, number>
  >({});
  const [documentVisible, setDocumentVisible] = useState(
    () =>
      typeof document === "undefined" || document.visibilityState === "visible",
  );
  const [windowFocused, setWindowFocused] = useState(
    () => typeof document === "undefined" || document.hasFocus(),
  );
  const [latestMessageVisible, setLatestMessageVisible] = useState(true);
  const [localLatest, setLocalLatest] = useState<
    Record<
      string,
      {
        body: string;
        createdAt: string;
        senderAttendeeId: string | null;
      }
    >
  >({});
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const realtimeChannelRef = useRef<RealtimeChannel | null>(null);
  const realtimeReadyRef = useRef(false);
  const lastReadBroadcastMessageIdRef = useRef<Record<string, string>>({});
  const unreadWakeupMessageIdsRef = useRef<Record<string, Set<string>>>({});
  const selectedMatchIdRef = useRef<string | null>(selectedMatchId);
  const documentVisibleRef = useRef(documentVisible);
  const windowFocusedRef = useRef(windowFocused);
  const latestMessageVisibleRef = useRef(latestMessageVisible);
  const wasMessagePanelActiveRef = useRef(documentVisible && windowFocused);

  const selectedConversation = useMemo(() => {
    const found = conversations.find(
      (conversation) => conversation.matchId === selectedMatchId,
    );
    if (found) return found;
    // Fallback: most recent conversation
    return (
      [...conversations].sort((a, b) => {
        const aTime = new Date(a.latestMessageAt ?? a.createdAt).getTime();
        const bTime = new Date(b.latestMessageAt ?? b.createdAt).getTime();
        return bTime - aTime;
      })[0] ?? null
    );
  }, [conversations, selectedMatchId]);
  const selectedConversationMatchId = selectedConversation?.matchId ?? null;

  selectedMatchIdRef.current = selectedMatchId;
  documentVisibleRef.current = documentVisible;
  windowFocusedRef.current = windowFocused;
  latestMessageVisibleRef.current = latestMessageVisible;

  useEffect(() => {
    if (!selectedMatchId && conversations.length > 0) {
      // Auto-select the conversation with the most recent message
      const mostRecent = [...conversations].sort((a, b) => {
        const aTime = new Date(a.latestMessageAt ?? a.createdAt).getTime();
        const bTime = new Date(b.latestMessageAt ?? b.createdAt).getTime();
        return bTime - aTime;
      })[0];
      setSelectedMatchId(mostRecent?.matchId ?? null);
    }
  }, [conversations, selectedMatchId]);

  useEffect(() => {
    if (initialMatchId) {
      setSelectedMatchId(initialMatchId);
      setMobileShowChat(true);
    }
  }, [initialMatchId]);

  const visibleConversations = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();
    const filtered = conversations.filter((conversation) => {
      if (!normalizedSearch) return true;
      return `${conversation.otherName} ${conversation.topic}`
        .toLowerCase()
        .includes(normalizedSearch);
    });

    return [...filtered].sort((a, b) => {
      const aLatest = localLatest[a.matchId]?.createdAt ?? a.latestMessageAt;
      const bLatest = localLatest[b.matchId]?.createdAt ?? b.latestMessageAt;
      const aTime = new Date(aLatest ?? a.createdAt).getTime();
      const bTime = new Date(bLatest ?? b.createdAt).getTime();
      return sort === "recent" ? bTime - aTime : aTime - bTime;
    });
  }, [conversations, localLatest, search, sort]);

  useEffect(() => {
    function syncActivityState() {
      setDocumentVisible(document.visibilityState === "visible");
      setWindowFocused(document.hasFocus());
    }

    syncActivityState();
    document.addEventListener("visibilitychange", syncActivityState);
    window.addEventListener("focus", syncActivityState);
    window.addEventListener("blur", syncActivityState);

    return () => {
      document.removeEventListener("visibilitychange", syncActivityState);
      window.removeEventListener("focus", syncActivityState);
      window.removeEventListener("blur", syncActivityState);
    };
  }, []);

  useEffect(() => {
    if (!selectedConversationMatchId) return;

    const node = messagesEndRef.current;
    if (!node) return;

    if (!("IntersectionObserver" in window)) {
      setLatestMessageVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => setLatestMessageVisible(Boolean(entry?.isIntersecting)),
      { threshold: 0.1 },
    );
    observer.observe(node);

    return () => observer.disconnect();
  }, [selectedConversationMatchId]);

  const broadcastConversationEvent = useCallback(
    async (
      event: "message_created" | "messages_read",
      payload: Record<string, string | undefined>,
    ) => {
      const channel = realtimeChannelRef.current;
      if (!channel || !realtimeReadyRef.current) return;

      await channel.send({
        type: "broadcast",
        event,
        payload,
      });
    },
    [],
  );

  const markRead = useCallback(
    async (
      matchId: string,
      options: { broadcast?: boolean } = { broadcast: true },
    ) => {
      const response = await fetch(
        `/api/event/${eventId}/matches/${matchId}/messages/read`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token }),
        },
      );
      const json = (await response.json().catch(() => null)) as ApiResponse<{
        lastReadAt: string;
      }> | null;

      if (!response.ok || !json?.success) return false;

      if (options.broadcast) {
        await broadcastConversationEvent("messages_read", {
          matchId,
          lastReadAt: json.data?.lastReadAt,
        });
      }

      return true;
    },
    [broadcastConversationEvent, eventId, token],
  );

  const incrementUnreadForWakeup = useCallback((data: NewMessageEvent) => {
    if (data.messageId) {
      const seenForMatch =
        unreadWakeupMessageIdsRef.current[data.matchId] ?? new Set<string>();
      if (seenForMatch.has(data.messageId)) return;

      seenForMatch.add(data.messageId);
      unreadWakeupMessageIdsRef.current[data.matchId] = seenForMatch;
    }

    setRealtimeUnreadCounts((prev) => ({
      ...prev,
      [data.matchId]: (prev[data.matchId] ?? 0) + 1,
    }));
    setReadMatchIds((prev) => {
      const next = new Set(prev);
      next.delete(data.matchId);
      return next;
    });
  }, []);

  const maybeMarkRead = useCallback(
    async ({
      matchId,
      viewerAttendeeId: nextViewerAttendeeId,
      nextMessages,
      broadcastRead = true,
    }: {
      matchId: string;
      viewerAttendeeId: string | null;
      nextMessages: MatchMessageDto[];
      broadcastRead?: boolean;
    }) => {
      const alreadyReadMessageId =
        lastReadBroadcastMessageIdRef.current[matchId] ?? null;
      const latestIncomingMessageId = latestUnreadIncomingMessageId({
        messages: nextMessages,
        viewerAttendeeId: nextViewerAttendeeId,
        alreadyReadMessageId,
      });

      if (!latestIncomingMessageId) return;

      const shouldRead = shouldMarkConversationRead({
        messages: nextMessages,
        viewerAttendeeId: nextViewerAttendeeId,
        selectedMatchId: selectedMatchIdRef.current,
        targetMatchId: matchId,
        documentVisible: documentVisibleRef.current,
        windowFocused: windowFocusedRef.current,
        latestMessageVisible: latestMessageVisibleRef.current,
        alreadyReadMessageId,
      });

      if (!shouldRead) return;

      const didMarkRead = await markRead(matchId, {
        broadcast: broadcastRead,
      });
      if (!didMarkRead) return;

      lastReadBroadcastMessageIdRef.current[matchId] = latestIncomingMessageId;
      delete unreadWakeupMessageIdsRef.current[matchId];
      setReadMatchIds((prev) => new Set(prev).add(matchId));
      setRealtimeUnreadCounts((prev) => {
        if (!prev[matchId]) return prev;
        const next = { ...prev };
        delete next[matchId];
        return next;
      });
    },
    [markRead],
  );

  const queryClient = useQueryClient();

  const fetchMessages = useCallback(
    async (matchId: string): Promise<MatchMessagesResult | null> => {
      const response = await fetch(
        `/api/event/${eventId}/matches/${matchId}/messages`,
      );
      const json = (await response.json()) as ApiResponse<MatchMessagesResult>;
      // Throw so the panel shows "Unable to load this conversation" instead of
      // an empty thread that looks like nobody has written yet.
      if (!json.success || !json.data) {
        throw new Error(json.message ?? "Unable to load messages.");
      }
      return json.data;
    },
    [eventId],
  );

  const messagesQuery = useQuery({
    queryKey: queryKeys.messages.byMatch(
      eventId,
      selectedConversationMatchId ?? "",
    ),
    queryFn: () =>
      selectedConversationMatchId
        ? fetchMessages(selectedConversationMatchId)
        : Promise.resolve(null),
    enabled: Boolean(selectedConversationMatchId),
    staleTime: Infinity, // Messages stay fresh, realtime handles updates
    gcTime: 10 * 60 * 1000, // Keep in cache 10 minutes
  });

  // Sync query data into component state
  useEffect(() => {
    const data = messagesQuery.data;
    if (!data || !selectedConversationMatchId) return;

    setMessages((prev) =>
      mergeServerMessages(prev, data.messages, selectedConversationMatchId),
    );
    setViewerAttendeeId(data.viewerAttendeeId);
    setChannelKey(data.conversation.realtimeChannelKey);
    const latestMessage = [...data.messages]
      .reverse()
      .find((message) => message.senderKind === "attendee");
    if (latestMessage) {
      setLocalLatest((prev) => ({
        ...prev,
        [selectedConversationMatchId]: {
          body: latestMessage.body,
          createdAt: latestMessage.createdAt,
          senderAttendeeId: latestMessage.senderAttendeeId,
        },
      }));
    }
    void maybeMarkRead({
      matchId: selectedConversationMatchId,
      viewerAttendeeId: data.viewerAttendeeId,
      nextMessages: data.messages,
      broadcastRead: true,
    });
  }, [messagesQuery.data, maybeMarkRead, selectedConversationMatchId]);

  const loading = messagesQuery.isLoading;
  const queryError = messagesQuery.error
    ? "Unable to load this conversation."
    : null;

  const refreshMessages = useCallback(
    async (
      matchId: string,
      options: { broadcastRead?: boolean; markRead?: boolean } = {
        broadcastRead: true,
        markRead: true,
      },
    ) => {
      const data = await fetchMessages(matchId);
      if (!data) return;

      // Update cache so switching back is instant
      queryClient.setQueryData(
        queryKeys.messages.byMatch(eventId, matchId),
        data,
      );

      setMessages((prev) => mergeServerMessages(prev, data.messages, matchId));
      setViewerAttendeeId(data.viewerAttendeeId);
      setChannelKey(data.conversation.realtimeChannelKey);
      const latestMessage = [...data.messages]
        .reverse()
        .find((message) => message.senderKind === "attendee");
      if (latestMessage) {
        setLocalLatest((prev) => ({
          ...prev,
          [matchId]: {
            body: latestMessage.body,
            createdAt: latestMessage.createdAt,
            senderAttendeeId: latestMessage.senderAttendeeId,
          },
        }));
      }
      if (options.markRead !== false) {
        void maybeMarkRead({
          matchId,
          viewerAttendeeId: data.viewerAttendeeId,
          nextMessages: data.messages,
          broadcastRead: options.broadcastRead !== false,
        });
      }
    },
    [eventId, fetchMessages, maybeMarkRead, queryClient],
  );

  // Clear messages when no conversation selected
  useEffect(() => {
    if (!selectedConversationMatchId) {
      setMessages([]);
      setViewerAttendeeId(null);
      setChannelKey(null);
    }
  }, [selectedConversationMatchId]);

  useEffect(() => {
    if (messages.length === 0) return;
    const latestMessage = messages[messages.length - 1];
    const latestIsMine =
      latestMessage?.senderKind === "attendee" &&
      latestMessage.senderAttendeeId === viewerAttendeeId;

    if (latestIsMine || latestMessageVisible) {
      messagesEndRef.current?.scrollIntoView({ block: "end" });
    }
  }, [latestMessageVisible, messages, viewerAttendeeId]);

  useEffect(() => {
    if (!selectedConversationMatchId || messages.length === 0) return;

    void maybeMarkRead({
      matchId: selectedConversationMatchId,
      viewerAttendeeId,
      nextMessages: messages,
      broadcastRead: true,
    });
  }, [maybeMarkRead, messages, selectedConversationMatchId, viewerAttendeeId]);

  useEffect(() => {
    const isActive = documentVisible && windowFocused;
    const wasActive = wasMessagePanelActiveRef.current;
    wasMessagePanelActiveRef.current = isActive;

    if (
      !shouldRefreshMessagesAfterActivityChange({
        hasSelectedConversation: Boolean(selectedConversationMatchId),
        wasActive,
        isActive,
      }) ||
      !selectedConversationMatchId
    ) {
      return;
    }

    void refreshMessages(selectedConversationMatchId, {
      markRead: true,
      broadcastRead: true,
    });
  }, [
    documentVisible,
    refreshMessages,
    selectedConversationMatchId,
    windowFocused,
  ]);

  // Subscribe to the selected conversation's broadcast channel (real-time chat)
  useEffect(() => {
    if (!channelKey || !selectedConversationMatchId) return;

    const supabase = createClient();
    const channel = supabase
      .channel(`match-conversation:${channelKey}`)
      .on("broadcast", { event: "message_created" }, () => {
        void refreshMessages(selectedConversationMatchId);
      })
      .on("broadcast", { event: "messages_read" }, () => {
        void refreshMessages(selectedConversationMatchId, {
          broadcastRead: false,
        });
      })
      .subscribe((status) => {
        realtimeReadyRef.current = status === "SUBSCRIBED";
      });

    realtimeChannelRef.current = channel;

    return () => {
      if (realtimeChannelRef.current === channel) {
        realtimeChannelRef.current = null;
        realtimeReadyRef.current = false;
      }
      void supabase.removeChannel(channel);
    };
  }, [channelKey, refreshMessages, selectedConversationMatchId]);

  // Handle incoming messages from the parent notification channel
  useEffect(() => {
    if (!messageListenerRef) return;

    const handler = (data: NewMessageEvent) => {
      if (data.body && data.createdAt) {
        setLocalLatest((prev) => ({
          ...prev,
          [data.matchId]: {
            body: data.body ?? "",
            createdAt: data.createdAt ?? "",
            senderAttendeeId: data.senderAttendeeId ?? null,
          },
        }));
      }

      // If this is the active conversation, refresh messages
      if (data.matchId === selectedMatchIdRef.current) {
        if (
          !documentVisibleRef.current ||
          !windowFocusedRef.current ||
          !latestMessageVisibleRef.current
        ) {
          incrementUnreadForWakeup(data);
        }
        void refreshMessages(data.matchId);
      } else {
        void fetchMessages(data.matchId).then((snapshot) => {
          if (!snapshot) return;

          queryClient.setQueryData(
            queryKeys.messages.byMatch(eventId, data.matchId),
            snapshot,
          );

          const latestMessage = [...snapshot.messages]
            .reverse()
            .find((message) => message.senderKind === "attendee");

          if (latestMessage) {
            setLocalLatest((prev) => ({
              ...prev,
              [data.matchId]: {
                body: latestMessage.body,
                createdAt: latestMessage.createdAt,
                senderAttendeeId: latestMessage.senderAttendeeId,
              },
            }));
          }
        });

        incrementUnreadForWakeup(data);
      }
    };

    messageListenerRef.current = handler;
    return () => {
      if (messageListenerRef.current === handler) {
        messageListenerRef.current = null;
      }
    };
  }, [
    eventId,
    fetchMessages,
    incrementUnreadForWakeup,
    messageListenerRef,
    queryClient,
    refreshMessages,
  ]);

  // Process any messages that arrived while this panel was not mounted
  const processedPendingRef = useRef(false);
  useEffect(() => {
    if (!pendingMessages?.length || !messageListenerRef?.current) return;
    if (processedPendingRef.current) return;
    processedPendingRef.current = true;
    for (const msg of pendingMessages) {
      messageListenerRef.current(msg);
    }
    onPendingMessagesProcessed?.();
  }, [pendingMessages, messageListenerRef, onPendingMessagesProcessed]);

  // Reset the guard when new pending messages arrive after processing
  useEffect(() => {
    if (!pendingMessages?.length) {
      processedPendingRef.current = false;
    }
  }, [pendingMessages]);

  async function sendMessage() {
    if (!selectedConversation || sending) return;
    if (!viewerAttendeeId) {
      setSendError("Conversation is still loading.");
      return;
    }

    const body = draft.trim();
    if (!body) {
      setSendError("Type a message first.");
      return;
    }
    if (body.length > MAX_MESSAGE_LENGTH) {
      setSendError(
        `Message must be ${MAX_MESSAGE_LENGTH} characters or fewer.`,
      );
      return;
    }

    setSending(true);
    setSendError(null);
    setDraft("");

    const optimisticMessage: MatchMessageDto = {
      id: `pending-${crypto.randomUUID()}`,
      conversationId: "",
      matchId: selectedConversation.matchId,
      senderKind: "attendee",
      senderAttendeeId: viewerAttendeeId,
      body,
      createdAt: new Date().toISOString(),
      readAt: null,
    };

    setMessages((prev) => [...prev, optimisticMessage]);
    setLocalLatest((prev) => ({
      ...prev,
      [selectedConversation.matchId]: {
        body: optimisticMessage.body,
        createdAt: optimisticMessage.createdAt,
        senderAttendeeId: optimisticMessage.senderAttendeeId,
      },
    }));

    try {
      const response = await fetch(
        `/api/event/${eventId}/matches/${selectedConversation.matchId}/messages`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token, body }),
        },
      );
      const json = (await response.json()) as ApiResponse<MatchMessagesResult>;
      if (!json.success || !json.data) {
        setMessages((prev) =>
          prev.filter((message) => message.id !== optimisticMessage.id),
        );
        setDraft(body);
        setSendError(json.message ?? "Message could not be sent.");
        return;
      }

      const [newMessage] = json.data.messages;
      if (newMessage) {
        setMessages((prev) => {
          if (prev.some((message) => message.id === newMessage.id)) {
            return prev.filter(
              (message) => message.id !== optimisticMessage.id,
            );
          }

          if (prev.some((message) => message.id === optimisticMessage.id)) {
            return prev.map((message) =>
              message.id === optimisticMessage.id ? newMessage : message,
            );
          }

          return [...prev, newMessage];
        });
        setLocalLatest((prev) => ({
          ...prev,
          [selectedConversation.matchId]: {
            body: newMessage.body,
            createdAt: newMessage.createdAt,
            senderAttendeeId: newMessage.senderAttendeeId,
          },
        }));
      }
      setViewerAttendeeId(json.data.viewerAttendeeId);
      setChannelKey(json.data.conversation.realtimeChannelKey);

      if (newMessage?.id) {
        void broadcastConversationEvent("message_created", {
          messageId: newMessage.id,
        });
      }
      void markRead(selectedConversation.matchId, { broadcast: true });
      setReadMatchIds((prev) =>
        new Set(prev).add(selectedConversation.matchId),
      );
    } catch {
      setMessages((prev) =>
        prev.filter((message) => message.id !== optimisticMessage.id),
      );
      setDraft(body);
      setSendError("Message could not be sent.");
    } finally {
      setSending(false);
    }
  }

  const decoratedConversations = visibleConversations.map((conversation) => {
    const latest = localLatest[conversation.matchId];
    const isRead = readMatchIds.has(conversation.matchId);
    return {
      ...conversation,
      latestMessageBody: latest?.body ?? conversation.latestMessageBody,
      latestMessageAt: latest?.createdAt ?? conversation.latestMessageAt,
      latestMessageSenderId:
        latest?.senderAttendeeId ?? conversation.latestMessageSenderId,
      unreadCount: isRead
        ? 0
        : conversation.unreadCount +
          (realtimeUnreadCounts[conversation.matchId] ?? 0),
    };
  });

  // Report total unread count to parent for the Messages tab badge
  const totalUnreadCount = useMemo(
    () => decoratedConversations.reduce((sum, c) => sum + c.unreadCount, 0),
    [decoratedConversations],
  );
  useEffect(() => {
    onUnreadCountChange?.(totalUnreadCount);
  }, [totalUnreadCount, onUnreadCountChange]);

  return (
    <main
      data-messages-open
      className="grid min-h-0 flex-1 grid-rows-[minmax(0,1fr)] overflow-hidden border-t border-border lg:grid-cols-[427px_minmax(0,1fr)]"
    >
      <aside
        className={[
          "flex min-h-0 flex-1 flex-col border-r border-border bg-background p-4",
          mobileShowChat ? "hidden lg:flex" : "flex",
        ].join(" ")}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-bold text-foreground">Messages</h2>
          <span className="rounded-full bg-surface-3 px-3 py-1 text-sm font-semibold text-muted-foreground">
            {conversations.length}{" "}
            {conversations.length === 1 ? "match" : "matches"}
          </span>
        </div>
        <div className="relative mb-4">
          <Search
            size={17}
            className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground"
          />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by name or topic"
            className="h-12 w-full rounded-sm border border-border bg-surface pl-11 pr-4 text-base text-foreground sm:text-sm shadow-sm outline-none transition-colors placeholder:text-muted-foreground focus:border-primary/60"
          />
        </div>
        <button
          type="button"
          onClick={() =>
            setSort((value) => (value === "recent" ? "oldest" : "recent"))
          }
          className="mb-3 inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground transition-colors hover:text-foreground"
        >
          {sort === "recent" ? "Most recent first" : "Oldest first"}
          <ChevronDown size={13} />
        </button>
        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto pr-1">
          {decoratedConversations.length === 0 ? (
            <div className="rounded-lg border border-border bg-surface p-5 text-sm text-muted-foreground shadow-sm">
              {conversations.length === 0
                ? "Unlocked matches will appear here once both people can chat."
                : "No conversations match your search."}
            </div>
          ) : (
            decoratedConversations.map((conversation) => (
              <ConversationListItem
                key={conversation.key}
                conversation={conversation}
                currentName={currentName}
                currentEmail={currentEmail}
                currentPhotoUrl={currentPhotoUrl}
                active={conversation.matchId === selectedConversation?.matchId}
                onClick={() => {
                  setSelectedMatchId(conversation.matchId);
                  setMobileShowChat(true);
                  // Immediately mark as read locally for badge update
                  setReadMatchIds((prev) =>
                    new Set(prev).add(conversation.matchId),
                  );
                  setRealtimeUnreadCounts((prev) => {
                    if (!prev[conversation.matchId]) return prev;
                    const next = { ...prev };
                    delete next[conversation.matchId];
                    return next;
                  });
                }}
              />
            ))
          )}
        </div>
      </aside>
      <section
        className={[
          "flex min-h-0 flex-col bg-background overflow-hidden",
          mobileShowChat ? "flex" : "hidden lg:flex",
        ].join(" ")}
      >
        {selectedConversation ? (
          <ConversationPane
            conversation={selectedConversation}
            currentName={currentName}
            currentEmail={currentEmail}
            currentPhotoUrl={currentPhotoUrl}
            viewerAttendeeId={viewerAttendeeId}
            messages={messages}
            loading={loading}
            error={sendError ?? queryError}
            draft={draft}
            sending={sending}
            onDraftChange={setDraft}
            onSend={sendMessage}
            messagesEndRef={messagesEndRef}
            onBack={() => setMobileShowChat(false)}
          />
        ) : (
          <EmptyConversation />
        )}
      </section>
    </main>
  );
}

function ConversationListItem({
  conversation,
  currentName,
  currentEmail,
  currentPhotoUrl,
  active,
  onClick,
}: {
  conversation: MessageConversation;
  currentName: string;
  currentEmail: string;
  currentPhotoUrl: string | null;
  active: boolean;
  onClick: () => void;
}): React.ReactElement {
  const preview = conversation.latestMessageBody ?? "Start the conversation";

  return (
    <button
      type="button"
      onClick={onClick}
      className={[
        "block w-full rounded-lg border bg-surface p-4 text-left shadow-sm transition-colors",
        active ? "border-primary/60" : "border-border hover:border-primary/30",
      ].join(" ")}
    >
      <div className="mb-3 flex items-center justify-between gap-3 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <Eye size={13} />
          Only visible to both of you ·{" "}
          {relativeTime(conversation.latestMessageAt ?? conversation.createdAt)}
        </span>
        {conversation.unreadCount > 0 && (
          <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-primary px-2 text-[11px] font-bold text-primary-foreground">
            {conversation.unreadCount}
          </span>
        )}
      </div>
      <div className="flex items-center gap-2 text-base">
        <Avatar
          photoUrl={currentPhotoUrl}
          name={currentName}
          email={currentEmail}
          size="sm"
        />
        <span className="font-bold text-foreground">You</span>
        <span className="text-muted-foreground">matched with</span>
        <Avatar
          photoUrl={conversation.otherPhotoUrl}
          name={conversation.otherName}
          email={conversation.otherEmail}
          size="sm"
        />
      </div>
      <p className="mt-2 truncate font-bold text-foreground font-heading">
        {conversation.otherName}
      </p>
      <p className="mt-1 line-clamp-2 text-sm leading-snug text-muted-foreground">
        You are{" "}
        <span
          className={
            conversation.role === "giver"
              ? "font-semibold text-success-fg"
              : "font-semibold text-info-fg"
          }
        >
          {conversation.role === "giver" ? "Giving" : "Receiving"}
        </span>{" "}
        for{" "}
        <span className="font-bold text-foreground">{conversation.topic}</span>
      </p>
      <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
        {preview}
      </p>
    </button>
  );
}

function ConversationPane({
  conversation,
  currentName,
  currentEmail,
  currentPhotoUrl,
  viewerAttendeeId,
  messages,
  loading,
  error,
  draft,
  sending,
  onDraftChange,
  onSend,
  messagesEndRef,
  onBack,
}: {
  conversation: MessageConversation;
  currentName: string;
  currentEmail: string;
  currentPhotoUrl: string | null;
  viewerAttendeeId: string | null;
  messages: MatchMessageDto[];
  loading: boolean;
  error: string | null;
  draft: string;
  sending: boolean;
  onDraftChange: (value: string) => void;
  onSend: () => void;
  messagesEndRef: React.MutableRefObject<HTMLDivElement | null>;
  onBack: () => void;
}): React.ReactElement {
  const [detailsOpen, setDetailsOpen] = useState(false);
  const matchedDate = format(new Date(conversation.createdAt), "MMMM d, yyyy");
  const roleLabel = conversation.otherOccupation?.trim() || "Attendee";
  const detailReason =
    conversation.matchReason?.trim() || buildMatchDetailReason(conversation);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="shrink-0 border-b border-border bg-surface">
        <div className="px-4 py-3 sm:px-5 sm:py-4">
          <div className="flex items-center justify-between gap-2 sm:gap-4">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={onBack}
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-sm text-muted-foreground transition-colors hover:bg-hover hover:text-foreground lg:hidden"
                aria-label="Back to conversations"
              >
                <ArrowLeft size={20} />
              </button>
              <div className="relative shrink-0">
                <Avatar
                  photoUrl={conversation.otherPhotoUrl}
                  name={conversation.otherName}
                  email={conversation.otherEmail}
                  size="lg"
                />
                <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-surface bg-success-fg" />
              </div>
              <div className="min-w-0">
                <h2 className="truncate text-lg font-bold text-foreground">
                  {conversation.otherName}
                </h2>
                <p className="truncate text-sm text-muted-foreground">
                  {roleLabel}
                </p>
              </div>
            </div>
            <span className="inline-flex shrink-0 rounded-full bg-surface-3 px-3 py-1 text-xs font-semibold text-muted-foreground">
              {conversation.role === "giver" ? "Giving" : "Receiving"}
            </span>
          </div>
        </div>

        <div className="border-t border-border px-4 sm:px-5">
          <div className="py-3">
            <button
              type="button"
              onClick={() => setDetailsOpen((value) => !value)}
              className="flex w-full items-center justify-between gap-4 text-left"
            >
              <span className="flex min-w-0 items-center gap-3">
                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <Users size={16} />
                </span>
                <span className="min-w-0 text-sm">
                  <span className="font-bold text-primary">Matched for: </span>
                  <span className="font-bold text-foreground">
                    {conversation.topic}
                  </span>
                  <span className="mx-2 text-muted-foreground">·</span>
                  <span className="text-muted-foreground">{matchedDate}</span>
                </span>
              </span>
              <ChevronDown
                size={16}
                className={[
                  "shrink-0 text-muted-foreground transition-transform",
                  detailsOpen ? "rotate-180" : "",
                ].join(" ")}
              />
            </button>

            {detailsOpen && (
              <div className="mt-3 max-w-[860px] sm:ml-[52px]">
                <p className="text-sm leading-relaxed text-muted-foreground">
                  {detailReason}
                </p>
                <div className="mt-4 grid gap-4 text-sm sm:grid-cols-3">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
                      Their Role
                    </p>
                    <p className="mt-1 font-semibold text-foreground">
                      {roleLabel}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
                      Matched On
                    </p>
                    <p className="mt-1 font-semibold text-foreground">
                      {matchedDate}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
                      Topic
                    </p>
                    <p className="mt-1 line-clamp-2 font-semibold text-foreground">
                      {conversation.topic}
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto px-3 py-4 sm:px-5 sm:py-6">
        <div className="space-y-4">
          {loading ? (
            <MessageSkeleton />
          ) : messages.length === 0 ? (
            <div className="flex min-h-[280px] items-center justify-center text-center">
              <div>
                <MessageSquare
                  size={42}
                  strokeWidth={1.6}
                  className="mx-auto mb-4 text-muted-foreground/30"
                />
                <h2 className="text-2xl font-bold text-foreground">
                  Start the conversation
                </h2>
                <p className="mt-2 text-sm text-muted-foreground">
                  Send a quick note while this match is fresh.
                </p>
              </div>
            </div>
          ) : (
            messages.map((message) =>
              message.senderKind === "dream" ? (
                <DreamIntroMessage key={message.id} message={message} />
              ) : (
                <MessageBubble
                  key={message.id}
                  message={message}
                  isMine={message.senderAttendeeId === viewerAttendeeId}
                  currentName={currentName}
                  currentEmail={currentEmail}
                  currentPhotoUrl={currentPhotoUrl}
                  otherName={conversation.otherName}
                  otherEmail={conversation.otherEmail}
                  otherPhotoUrl={conversation.otherPhotoUrl}
                />
              ),
            )
          )}
          <div ref={messagesEndRef} />
        </div>
      </div>

      <footer className="shrink-0 border-t border-border bg-surface px-3 py-3 sm:px-5 sm:py-4">
        <div>
          {error && (
            <p className="mb-2 text-sm font-medium text-danger-fg">{error}</p>
          )}
          <div className="flex items-end gap-2 rounded-lg border border-border bg-surface p-2 shadow-sm focus-within:border-primary/60 sm:gap-3">
            <textarea
              value={draft}
              onChange={(event) => onDraftChange(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  onSend();
                }
              }}
              rows={1}
              maxLength={MAX_MESSAGE_LENGTH}
              placeholder={`Message ${conversation.otherName}`}
              className="max-h-36 min-h-11 flex-1 resize-none bg-transparent px-3 py-2.5 text-base text-foreground sm:text-sm outline-none placeholder:text-muted-foreground"
            />
            <button
              type="button"
              onClick={onSend}
              disabled={sending || draft.trim().length === 0}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-sm bg-foreground text-background transition-colors hover:bg-foreground/90 disabled:opacity-35"
              aria-label="Send message"
            >
              <Send size={17} />
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}

function MessageBubble({
  message,
  isMine,
  currentName,
  currentEmail,
  currentPhotoUrl,
  otherName,
  otherEmail,
  otherPhotoUrl,
}: {
  message: MatchMessageDto;
  isMine: boolean;
  currentName: string;
  currentEmail: string;
  currentPhotoUrl: string | null;
  otherName: string;
  otherEmail: string;
  otherPhotoUrl: string | null;
}): React.ReactElement {
  const readLabel = message.id.startsWith(PENDING_MESSAGE_PREFIX)
    ? "Sending"
    : message.readAt
      ? "Read"
      : "Sent";

  return (
    <div
      className={[
        "flex items-end gap-2",
        isMine ? "justify-end" : "justify-start",
      ].join(" ")}
    >
      {!isMine && (
        <Avatar
          photoUrl={otherPhotoUrl}
          name={otherName}
          email={otherEmail}
          size="sm"
        />
      )}
      <div
        className={[
          "flex max-w-[min(85%,640px)] flex-col sm:max-w-[min(72%,640px)]",
          isMine ? "items-end" : "items-start",
        ].join(" ")}
      >
        <div
          className={[
            "rounded-2xl px-4 py-3 text-sm leading-relaxed shadow-sm",
            isMine
              ? "rounded-br-md bg-foreground text-background"
              : "rounded-bl-md border border-border bg-surface text-foreground",
          ].join(" ")}
        >
          <p className="whitespace-pre-wrap break-words">{message.body}</p>
        </div>
        <p
          className={[
            "mt-1.5 text-[11px] text-muted-foreground",
            isMine ? "pr-1" : "pl-1",
          ].join(" ")}
        >
          {format(new Date(message.createdAt), "p")}
          {isMine && (
            <span className="ml-2 inline-flex items-center gap-1 align-baseline leading-none">
              <CheckCheck size={12} className="translate-y-px" />
              {readLabel}
            </span>
          )}
        </p>
      </div>
      {isMine && (
        <Avatar
          photoUrl={currentPhotoUrl}
          name={currentName}
          email={currentEmail}
          size="sm"
        />
      )}
    </div>
  );
}

function DreamIntroMessage({
  message,
}: {
  message: MatchMessageDto;
}): React.ReactElement {
  return (
    <div className="flex items-end justify-start gap-2">
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
        <Users size={15} />
      </div>
      <div className="flex max-w-[min(85%,640px)] flex-col items-start sm:max-w-[min(72%,640px)]">
        <div className="rounded-2xl rounded-bl-md border border-border bg-surface px-4 py-3 text-sm leading-relaxed text-foreground shadow-sm">
          <div className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-primary/5 px-2.5 py-1 text-[11px] font-bold text-primary">
            <Users size={13} />
            Dream
          </div>
          <p className="whitespace-pre-wrap break-words">{message.body}</p>
        </div>
        <p className="mt-1.5 pl-1 text-[11px] text-muted-foreground">
          {format(new Date(message.createdAt), "p")}
        </p>
      </div>
    </div>
  );
}

function EmptyConversation(): React.ReactElement {
  return (
    <div className="flex min-h-[calc(100vh-7rem)] items-center justify-center px-6 py-16 text-center">
      <div>
        <div className="relative mx-auto mb-6 h-16 w-20 text-muted-foreground/20">
          <MessageSquare
            size={44}
            strokeWidth={1.6}
            className="absolute bottom-0 left-1"
          />
          <MessageSquare
            size={44}
            strokeWidth={1.6}
            className="absolute right-1 top-0"
          />
        </div>
        <h2 className="text-2xl font-bold text-foreground">
          Pick up where you left off
        </h2>
        <p className="mt-3 text-muted-foreground">
          Select a conversation and chat away.
        </p>
      </div>
    </div>
  );
}

function MessageSkeleton(): React.ReactElement {
  return (
    <div className="space-y-4 py-6">
      <div className="h-20 w-3/5 rounded-2xl bg-surface-3" />
      <div className="ml-auto h-24 w-2/3 rounded-2xl bg-surface-3" />
      <div className="h-16 w-1/2 rounded-2xl bg-surface-3" />
    </div>
  );
}

function buildConversations(
  matches: AttendeeMatchView[],
): MessageConversation[] {
  return matches
    .filter((match) => match.status === "unlocked")
    .map((match) => ({
      key: match.id,
      matchId: match.id,
      otherName: match.otherName,
      otherEmail: match.otherEmail,
      otherPhotoUrl: match.otherPhotoUrl,
      otherOccupation: match.otherOccupation,
      role: match.role,
      createdAt: match.createdAt,
      topic: topicFor(match),
      matchReason: match.whySentence ?? null,
      dreamText: match.dreamText,
      giveText: match.giveText,
      latestMessageBody: match.latestMessageBody ?? null,
      latestMessageAt: match.latestMessageAt ?? null,
      latestMessageSenderId: match.latestMessageSenderId ?? null,
      unreadCount: match.unreadCount ?? 0,
      realtimeChannelKey: match.realtimeChannelKey ?? null,
    }));
}

function topicFor(match: AttendeeMatchView): string {
  const text = match.role === "giver" ? match.dreamText : match.giveText;
  const fallback = match.dreamText ?? match.giveText ?? "a useful introduction";
  const sentence = (text ?? fallback).replace(/\s+/g, " ").trim();
  return sentence.length > 72 ? `${sentence.slice(0, 72)}...` : sentence;
}

function buildMatchDetailReason(conversation: MessageConversation): string {
  const dreamText = cleanInlineText(conversation.dreamText);
  const giveText = cleanInlineText(conversation.giveText);

  if (dreamText && giveText) {
    return conversation.role === "giver"
      ? `Dream matched you because your Give can move their Dream forward. Their Dream is "${truncateInline(dreamText)}" and the Give on this match is "${truncateInline(giveText)}".`
      : `Dream matched you because their Give can move your Dream forward. Your Dream is "${truncateInline(dreamText)}" and their Give is "${truncateInline(giveText)}".`;
  }

  if (dreamText) {
    return `Dream opened this thread around the Dream "${truncateInline(dreamText)}".`;
  }

  if (giveText) {
    return `Dream opened this thread around the Give "${truncateInline(giveText)}".`;
  }

  return "Dream opened this thread because this match looked worth a direct conversation.";
}

function cleanInlineText(value: string | null): string {
  return (value ?? "").replace(/\s+/g, " ").trim();
}

function truncateInline(value: string, maxLength = 180): string {
  if (value.length <= maxLength) return value;
  return `${value.slice(0, maxLength - 3).trim()}...`;
}

function relativeTime(value: string): string {
  const timestamp = new Date(value).getTime();
  if (Number.isNaN(timestamp)) return "Recently";

  const diffMs = Date.now() - timestamp;
  const minutes = Math.floor(diffMs / 60000);
  if (minutes < 1) return "Recently";
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hr`;
  const days = Math.floor(hours / 24);
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days} days`;
  return format(new Date(value), "MMM d");
}
