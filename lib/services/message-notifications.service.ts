import type { SupabaseClient } from "@supabase/supabase-js";

import { sendMessageNotificationEmail } from "@/lib/email/send-message-notification";
import { resolveHostName } from "@/lib/organizer/host-name";
import type {
  DbAttendee,
  DbMatch,
  DbMatchConversation,
  DbMatchMessage,
  DbMatchMessageEmailNotification,
  DbMatchMessageRead,
} from "@/types/database";
import { emailLogService } from "./email-log.service";
import { shouldSendMessageNotification } from "./message-notification-policy";

type MessageNotificationMatch = Pick<
  DbMatch,
  "id" | "attendee_a_id" | "attendee_b_id" | "status"
>;
type MessageNotificationConversation = Pick<
  DbMatchConversation,
  "id" | "match_id"
>;
type MessageNotificationMessage = Pick<
  DbMatchMessage,
  "id" | "match_id" | "conversation_id" | "sender_attendee_id" | "created_at"
>;

interface SendUnreadMessageNotificationArgs {
  admin: SupabaseClient;
  eventId: string;
  match: MessageNotificationMatch;
  conversation: MessageNotificationConversation;
  message: MessageNotificationMessage;
}

interface AttendeeForNotification {
  id: string;
  name: string;
  email: string;
  notification_email: string | null;
  token: string;
  unsubscribe_token: string;
  email_opt_out_at: string | null;
  email_bounced_at: string | null;
}

function otherAttendeeId(
  match: MessageNotificationMatch,
  senderAttendeeId: string | null,
): string | null {
  if (!senderAttendeeId) return null;
  if (match.attendee_a_id === senderAttendeeId) return match.attendee_b_id;
  if (match.attendee_b_id === senderAttendeeId) return match.attendee_a_id;
  return null;
}

async function logMessageNotificationAttempt({
  admin,
  eventId,
  recipientAttendeeId,
  success,
}: {
  admin: SupabaseClient;
  eventId: string;
  recipientAttendeeId: string;
  success: boolean;
}): Promise<void> {
  await emailLogService.logEmail(admin, {
    attendeeId: recipientAttendeeId,
    eventId,
    emailType: "message_notification",
    status: success ? "sent" : "failed",
  });
}

export async function sendUnreadMessageNotification({
  admin,
  eventId,
  match,
  conversation,
  message,
}: SendUnreadMessageNotificationArgs): Promise<void> {
  try {
    const senderAttendeeId = message.sender_attendee_id;
    const recipientAttendeeId = otherAttendeeId(match, senderAttendeeId);
    if (!senderAttendeeId || !recipientAttendeeId) return;
    if (senderAttendeeId === recipientAttendeeId) return;

    const [senderRes, recipientRes, eventRes, readRes, notificationRes] =
      await Promise.all([
        admin
          .from("event_attendees")
          .select("id, name")
          .eq("id", senderAttendeeId)
          .single<Pick<DbAttendee, "id" | "name">>(),
        admin
          .from("event_attendees")
          .select(
            "id, name, email, notification_email, token, unsubscribe_token, email_opt_out_at, email_bounced_at",
          )
          .eq("id", recipientAttendeeId)
          .single<AttendeeForNotification>(),
        admin
          .from("events")
          .select("name, host_name, organizer_id, logo_url, accent_color")
          .eq("id", eventId)
          .single<{
            name: string;
            host_name: string | null;
            organizer_id: string;
            logo_url: string | null;
            accent_color: string | null;
          }>(),
        admin
          .from("match_message_reads")
          .select("last_read_at")
          .eq("conversation_id", conversation.id)
          .eq("attendee_id", recipientAttendeeId)
          .maybeSingle<Pick<DbMatchMessageRead, "last_read_at">>(),
        admin
          .from("match_message_email_notifications")
          .select("last_sent_at")
          .eq("conversation_id", conversation.id)
          .eq("recipient_attendee_id", recipientAttendeeId)
          .maybeSingle<Pick<DbMatchMessageEmailNotification, "last_sent_at">>(),
      ]);

    const sender = senderRes.data;
    const recipient = recipientRes.data;
    const event = eventRes.data;
    if (!sender || !recipient || !event) return;

    // The host the attendee knows: the event's own, else the organizer's.
    const { data: hostProfile } = await admin
      .from("users_profiles")
      .select("host_name, name")
      .eq("id", event.organizer_id)
      .maybeSingle();

    const shouldSend = shouldSendMessageNotification({
      matchStatus: match.status,
      senderAttendeeId,
      recipientAttendeeId,
      messageCreatedAt: message.created_at,
      recipientLastReadAt: readRes.data?.last_read_at ?? null,
      priorNotificationLastSentAt: notificationRes.data?.last_sent_at ?? null,
    });
    if (!shouldSend) return;
    if (recipient.email_opt_out_at || recipient.email_bounced_at) return;

    const result = await sendMessageNotificationEmail({
      to: recipient.notification_email ?? recipient.email,
      recipientName: recipient.name,
      senderName: sender.name,
      eventName: event.name,
      eventId,
      matchId: match.id,
      token: recipient.token,
      unsubscribeToken: recipient.unsubscribe_token,
      organizerName: resolveHostName(
        event.host_name,
        hostProfile?.host_name,
        hostProfile?.name,
      ),
      organizerLogoUrl: event.logo_url,
      organizerAccentColor: event.accent_color,
    });

    await logMessageNotificationAttempt({
      admin,
      eventId,
      recipientAttendeeId,
      success: result.success,
    });

    if (!result.success) return;

    const now = new Date().toISOString();
    await admin.from("match_message_email_notifications").upsert(
      {
        event_id: eventId,
        match_id: match.id,
        conversation_id: conversation.id,
        recipient_attendee_id: recipientAttendeeId,
        last_message_id: message.id,
        last_message_created_at: message.created_at,
        last_sent_at: now,
        updated_at: now,
      },
      { onConflict: "conversation_id,recipient_attendee_id" },
    );
  } catch {
    // Message delivery is best-effort; never fail the saved chat message.
  }
}
