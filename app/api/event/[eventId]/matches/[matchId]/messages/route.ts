import { after, type NextRequest, NextResponse } from "next/server";
import { PHRASING_MODEL, PHRASING_REASONING } from "@/lib/ai/models";
import { safetyIdentifier } from "@/lib/ai/safety";

import {
  ensureMatchConversation,
  validateUnlockedMatchMessageAccess,
} from "@/lib/attendee-match-messages";
import { getAttendeeToken } from "@/lib/auth/attendee";
import { openai } from "@/lib/clients/openai";
import { limitAttendeeAi, tooManyRequests } from "@/lib/rate-limit";
import { sendUnreadMessageNotification } from "@/lib/services/message-notifications.service";
import { createAdminClient } from "@/lib/supabase/admin";
import type { ApiResponse } from "@/types";
import type {
  DbAttendee,
  DbDream,
  DbGive,
  DbMatch,
  DbMatchConversation,
  DbMatchMessage,
  DbMatchMessageRead,
} from "@/types/database";

interface RouteParams {
  params: Promise<{ eventId: string; matchId: string }>;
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

interface CreateMessageBody {
  token?: string;
  body?: string;
}

const MAX_MESSAGE_LENGTH = 2000;
const DREAM_INTRO_MODEL = PHRASING_MODEL;

export async function GET(
  request: NextRequest,
  { params }: RouteParams,
): Promise<NextResponse<ApiResponse<MatchMessagesResult>>> {
  const { eventId, matchId } = await params;
  const token = getAttendeeToken(request, eventId);
  const admin = createAdminClient();

  const access = await validateUnlockedMatchMessageAccess({
    admin,
    eventId,
    matchId,
    token,
  });

  if (!access.ok) {
    return NextResponse.json(
      { data: null, success: false, message: access.message },
      { status: access.status },
    );
  }

  const conversation = await ensureMatchConversation(admin, eventId, matchId);
  if (!conversation) {
    return NextResponse.json(
      {
        data: null,
        success: false,
        message: "Unable to open this conversation.",
      },
      { status: 500 },
    );
  }

  const introWait = needsDreamIntro(conversation)
    ? await limitAttendeeAi(request, "match-intro", access.attendee.id)
    : null;
  const intro =
    introWait === null
      ? await ensureDreamIntro({
          admin,
          conversation,
          match: access.match,
          userId: access.attendee.id,
        })
      : conversation;
  const otherAttendeeId =
    access.match.attendee_a_id === access.attendee.id
      ? access.match.attendee_b_id
      : access.match.attendee_a_id;

  const [messagesRes, otherReadRes] = await Promise.all([
    admin
      .from("match_messages")
      .select(
        "id, conversation_id, match_id, sender_attendee_id, body, created_at",
      )
      .eq("conversation_id", conversation.id)
      .is("deleted_at", null)
      .order("created_at", { ascending: true })
      .limit(200)
      .returns<
        Pick<
          DbMatchMessage,
          | "id"
          | "conversation_id"
          | "match_id"
          | "sender_attendee_id"
          | "body"
          | "created_at"
        >[]
      >(),
    otherAttendeeId
      ? admin
          .from("match_message_reads")
          .select("last_read_at")
          .eq("conversation_id", conversation.id)
          .eq("attendee_id", otherAttendeeId)
          .maybeSingle<Pick<DbMatchMessageRead, "last_read_at">>()
      : Promise.resolve({ data: null }),
  ]);

  const otherLastReadAt = otherReadRes.data?.last_read_at ?? null;
  const attendeeMessages = (messagesRes.data ?? []).map((message) =>
    toMessageDto({
      message,
      viewerAttendeeId: access.attendee.id,
      otherLastReadAt,
    }),
  );
  const dreamIntro = toDreamIntroDto(intro, conversation);

  return NextResponse.json({
    data: {
      conversation: {
        id: conversation.id,
        matchId: conversation.match_id,
        realtimeChannelKey: conversation.realtime_channel_key,
      },
      viewerAttendeeId: access.attendee.id,
      messages: [dreamIntro, ...attendeeMessages],
    },
    success: true,
  });
}

export async function POST(
  request: NextRequest,
  { params }: RouteParams,
): Promise<NextResponse<ApiResponse<MatchMessagesResult>>> {
  const { eventId, matchId } = await params;
  let body: CreateMessageBody;
  try {
    body = (await request.json()) as CreateMessageBody;
  } catch {
    return NextResponse.json(
      { data: null, success: false, message: "Invalid JSON body." },
      { status: 400 },
    );
  }

  const text = body.body?.trim() ?? "";
  if (!text) {
    return NextResponse.json(
      { data: null, success: false, message: "Message cannot be empty." },
      { status: 400 },
    );
  }

  if (text.length > MAX_MESSAGE_LENGTH) {
    return NextResponse.json(
      {
        data: null,
        success: false,
        message: `Message must be ${MAX_MESSAGE_LENGTH} characters or fewer.`,
      },
      { status: 400 },
    );
  }

  const admin = createAdminClient();
  const access = await validateUnlockedMatchMessageAccess({
    admin,
    eventId,
    matchId,
    token: getAttendeeToken(request, eventId, body.token),
  });

  if (!access.ok) {
    return NextResponse.json(
      { data: null, success: false, message: access.message },
      { status: access.status },
    );
  }

  const conversation = await ensureMatchConversation(admin, eventId, matchId);
  if (!conversation) {
    return NextResponse.json(
      {
        data: null,
        success: false,
        message: "Unable to open this conversation.",
      },
      { status: 500 },
    );
  }

  const { data: inserted, error } = await admin
    .from("match_messages")
    .insert({
      event_id: eventId,
      match_id: matchId,
      conversation_id: conversation.id,
      sender_attendee_id: access.attendee.id,
      body: text,
    })
    .select(
      "id, conversation_id, match_id, sender_attendee_id, body, created_at",
    )
    .single<
      Pick<
        DbMatchMessage,
        | "id"
        | "conversation_id"
        | "match_id"
        | "sender_attendee_id"
        | "body"
        | "created_at"
      >
    >();

  if (error || !inserted) {
    return NextResponse.json(
      { data: null, success: false, message: "Failed to send message." },
      { status: 500 },
    );
  }

  await admin
    .from("match_conversations")
    .update({ updated_at: new Date().toISOString() })
    .eq("id", conversation.id);

  // Notify the other attendee via their personal notification channel
  const recipientAttendeeId =
    access.match.attendee_a_id === access.attendee.id
      ? access.match.attendee_b_id
      : access.match.attendee_a_id;
  if (recipientAttendeeId) {
    try {
      const notifyChannel = admin.channel(
        `attendee-notifications:${recipientAttendeeId}`,
      );
      await new Promise<void>((resolve) => {
        const timeout = setTimeout(() => {
          void admin.removeChannel(notifyChannel);
          resolve();
        }, 3000);

        notifyChannel.subscribe((status) => {
          if (status === "SUBSCRIBED") {
            void notifyChannel
              .send({
                type: "broadcast",
                event: "new_message",
                payload: {
                  matchId,
                  messageId: inserted.id,
                  createdAt: inserted.created_at,
                },
              })
              .finally(() => {
                clearTimeout(timeout);
                void admin.removeChannel(notifyChannel);
                resolve();
              });
          }
        });
      });
    } catch {
      // Don't let notification failure block the response
    }
  }

  // The sender should not wait on the recipient's email. `after` runs once
  // the response has been sent and keeps the function alive until it settles.
  after(async () => {
    try {
      await sendUnreadMessageNotification({
        admin,
        eventId,
        match: access.match,
        conversation,
        message: inserted,
      });
    } catch (err) {
      console.error("Message notification failed:", err);
    }
  });

  return NextResponse.json({
    data: {
      conversation: {
        id: conversation.id,
        matchId: conversation.match_id,
        realtimeChannelKey: conversation.realtime_channel_key,
      },
      viewerAttendeeId: access.attendee.id,
      messages: [
        toMessageDto({
          message: inserted,
          viewerAttendeeId: access.attendee.id,
          otherLastReadAt: null,
        }),
      ],
    },
    success: true,
  });
}

function toMessageDto({
  message,
  viewerAttendeeId,
  otherLastReadAt,
}: {
  message: Pick<
    DbMatchMessage,
    | "id"
    | "conversation_id"
    | "match_id"
    | "sender_attendee_id"
    | "body"
    | "created_at"
  >;
  viewerAttendeeId: string;
  otherLastReadAt: string | null;
}): MatchMessageDto {
  const isViewerMessage = message.sender_attendee_id === viewerAttendeeId;
  const readAt =
    isViewerMessage &&
    otherLastReadAt &&
    new Date(otherLastReadAt).getTime() >=
      new Date(message.created_at).getTime()
      ? otherLastReadAt
      : null;

  return {
    id: message.id,
    conversationId: message.conversation_id,
    matchId: message.match_id,
    senderKind: "attendee",
    senderAttendeeId: message.sender_attendee_id,
    body: message.body,
    createdAt: message.created_at,
    readAt,
  };
}

function toDreamIntroDto(
  intro: Pick<
    DbMatchConversation,
    "id" | "match_id" | "dream_intro_body" | "dream_intro_created_at"
  >,
  conversation: DbMatchConversation,
): MatchMessageDto {
  return {
    id: `dream-intro-${intro.id}`,
    conversationId: intro.id,
    matchId: intro.match_id,
    senderKind: "dream",
    senderAttendeeId: null,
    body:
      intro.dream_intro_body ??
      "Dream opened this thread so both attendees can follow up directly.",
    createdAt: intro.dream_intro_created_at ?? conversation.created_at,
    readAt: null,
  };
}

function needsDreamIntro(
  conversation: Pick<
    DbMatchConversation,
    "dream_intro_body" | "dream_intro_created_at"
  >,
): boolean {
  return !(
    conversation.dream_intro_body &&
    conversation.dream_intro_created_at &&
    !isTemplateDreamIntro(conversation.dream_intro_body)
  );
}

async function ensureDreamIntro({
  admin,
  conversation,
  match,
  userId,
}: {
  admin: ReturnType<typeof createAdminClient>;
  conversation: DbMatchConversation;
  userId: string;
  match: {
    attendee_a_id: string | null;
    attendee_b_id: string | null;
    direction: DbMatch["direction"];
    dream_id: string | null;
    give_id: string | null;
    why_sentence: string | null;
  };
}): Promise<
  Pick<
    DbMatchConversation,
    "id" | "match_id" | "dream_intro_body" | "dream_intro_created_at"
  >
> {
  if (!needsDreamIntro(conversation)) return conversation;

  const attendeeIds = [match.attendee_a_id, match.attendee_b_id].filter(
    Boolean,
  ) as string[];
  const [attendeesRes, dreamRes, giveRes] = await Promise.all([
    attendeeIds.length > 0
      ? admin
          .from("event_attendees")
          .select("id, name")
          .in("id", attendeeIds)
          .returns<Pick<DbAttendee, "id" | "name">[]>()
      : Promise.resolve({ data: [] as Pick<DbAttendee, "id" | "name">[] }),
    match.dream_id
      ? admin
          .from("dreams")
          .select("attendee_id, description")
          .eq("id", match.dream_id)
          .maybeSingle<Pick<DbDream, "attendee_id" | "description">>()
      : Promise.resolve({ data: null }),
    match.give_id
      ? admin
          .from("gives")
          .select("attendee_id, description")
          .eq("id", match.give_id)
          .maybeSingle<Pick<DbGive, "attendee_id" | "description">>()
      : Promise.resolve({ data: null }),
  ]);

  const attendees = new Map(
    (attendeesRes.data ?? []).map((attendee) => [attendee.id, attendee.name]),
  );
  const attendeeAName =
    (match.attendee_a_id && attendees.get(match.attendee_a_id)) ||
    "one attendee";
  const attendeeBName =
    (match.attendee_b_id && attendees.get(match.attendee_b_id)) ||
    "another attendee";
  const dreamOwnerName =
    (dreamRes.data?.attendee_id && attendees.get(dreamRes.data.attendee_id)) ||
    inferDreamOwnerName({
      match,
      attendeeAName,
      attendeeBName,
    });
  const giveOwnerName =
    (giveRes.data?.attendee_id && attendees.get(giveRes.data.attendee_id)) ||
    inferGiveOwnerName({
      match,
      attendeeAName,
      attendeeBName,
    });
  const existingTemplateIntro = conversation.dream_intro_body ?? null;
  const introBody =
    (await generateDreamIntro({
      attendeeAName,
      attendeeBName,
      dreamOwnerName,
      giveOwnerName,
      reason: match.why_sentence,
      dreamText: dreamRes.data?.description ?? null,
      giveText: giveRes.data?.description ?? null,
      userId,
    })) ??
    existingTemplateIntro ??
    buildFallbackDreamIntro({
      attendeeAName,
      attendeeBName,
      dreamOwnerName,
      giveOwnerName,
      reason: match.why_sentence,
      dreamText: dreamRes.data?.description ?? null,
      giveText: giveRes.data?.description ?? null,
    });
  const introCreatedAt =
    conversation.dream_intro_created_at ?? new Date().toISOString();

  const { data: updated } = await admin
    .from("match_conversations")
    .update({
      dream_intro_body: introBody,
      dream_intro_created_at: introCreatedAt,
    })
    .eq("id", conversation.id)
    .select("id, match_id, dream_intro_body, dream_intro_created_at")
    .single<
      Pick<
        DbMatchConversation,
        "id" | "match_id" | "dream_intro_body" | "dream_intro_created_at"
      >
    >();

  return (
    updated ?? {
      id: conversation.id,
      match_id: conversation.match_id,
      dream_intro_body: introBody,
      dream_intro_created_at: introCreatedAt,
    }
  );
}

async function generateDreamIntro({
  attendeeAName,
  attendeeBName,
  dreamOwnerName,
  giveOwnerName,
  reason,
  dreamText,
  giveText,
  userId,
}: {
  attendeeAName: string;
  attendeeBName: string;
  dreamOwnerName: string;
  giveOwnerName: string;
  reason: string | null;
  dreamText: string | null;
  giveText: string | null;
  userId: string;
}): Promise<string | null> {
  const normalizedDream = dreamText?.replace(/\s+/g, " ").trim();
  const normalizedGive = giveText?.replace(/\s+/g, " ").trim();
  const normalizedReason = reason?.replace(/\s+/g, " ").trim();

  if (!normalizedDream && !normalizedGive && !normalizedReason) {
    return null;
  }

  try {
    const completion = await openai.chat.completions.create({
      model: DREAM_INTRO_MODEL,
      reasoning_effort: PHRASING_REASONING,
      safety_identifier: safetyIdentifier(userId),
      temperature: 0.45,
      max_completion_tokens: 130,
      messages: [
        {
          role: "system",
          content: `You are Dream, a concise matchmaking host inside a private attendee chat.

Write one warm, specific intro message that explains why two attendees were connected.

Rules:
- Output plain text only.
- 35-70 words.
- Mention both attendee names.
- Explain the concrete relationship between the Dream and the Give.
- Use the provided match reason only if it adds useful specificity.
- Do not say "Dream connected", "Dream introduced", "AI", "algorithm", "score", or "compatibility". // copy-ok: instructs the model to avoid these words
- Do not promise an outcome or invent details beyond the inputs.`,
        },
        {
          role: "user",
          content: `Attendees: ${attendeeAName} and ${attendeeBName}
Dream owner: ${dreamOwnerName}
Give owner: ${giveOwnerName}
Dream: ${normalizedDream ?? "Not provided"}
Give: ${normalizedGive ?? "Not provided"}
Existing match reason: ${normalizedReason ?? "Not provided"}

Write Dream's opening message for the thread.`,
        },
      ],
    });

    return cleanDreamIntro(completion.choices[0]?.message?.content);
  } catch {
    return null;
  }
}

function cleanDreamIntro(value: string | null | undefined): string | null {
  let cleaned = value?.replace(/\s+/g, " ").trim();
  if (!cleaned) return null;

  if (
    (cleaned.startsWith('"') && cleaned.endsWith('"')) ||
    (cleaned.startsWith("'") && cleaned.endsWith("'"))
  ) {
    cleaned = cleaned.slice(1, -1).trim();
  }

  return cleaned.slice(0, 700);
}

function buildFallbackDreamIntro({
  attendeeAName,
  attendeeBName,
  dreamOwnerName,
  giveOwnerName,
  reason,
  dreamText,
  giveText,
}: {
  attendeeAName: string;
  attendeeBName: string;
  dreamOwnerName: string;
  giveOwnerName: string;
  reason: string | null;
  dreamText: string | null;
  giveText: string | null;
}): string {
  const normalizedReason = reason?.replace(/\s+/g, " ").trim();
  if (dreamText && giveText) {
    const reasonSentence = normalizedReason ? ` ${normalizedReason}` : "";
    return `I opened this thread for ${attendeeAName} and ${attendeeBName} because ${giveOwnerName}'s Give lines up with ${dreamOwnerName}'s Dream. ${dreamOwnerName} is looking for "${truncateForIntro(dreamText)}", and ${giveOwnerName} offered "${truncateForIntro(giveText)}".${reasonSentence}`;
  }

  if (normalizedReason) {
    return `I opened this thread for ${attendeeAName} and ${attendeeBName}. ${normalizedReason}`;
  }

  return `I opened this thread for ${attendeeAName} and ${attendeeBName} because one attendee's Dream and the other attendee's Give looked worth a direct conversation.`;
}

function truncateForIntro(value: string): string {
  const normalized = value.replace(/\s+/g, " ").trim();
  return normalized.length > 130
    ? `${normalized.slice(0, 127)}...`
    : normalized;
}

function isTemplateDreamIntro(value: string): boolean {
  return (
    value.startsWith("Dream introduced ") ||
    value.startsWith("Dream connected ")
  );
}

function inferDreamOwnerName({
  match,
  attendeeAName,
  attendeeBName,
}: {
  match: Pick<DbMatch, "direction">;
  attendeeAName: string;
  attendeeBName: string;
}): string {
  return match.direction === "a_gives_b" ? attendeeBName : attendeeAName;
}

function inferGiveOwnerName({
  match,
  attendeeAName,
  attendeeBName,
}: {
  match: Pick<DbMatch, "direction">;
  attendeeAName: string;
  attendeeBName: string;
}): string {
  return match.direction === "a_gives_b" ? attendeeAName : attendeeBName;
}
