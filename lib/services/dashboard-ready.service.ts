/**
 * The "your dashboard is ready" email, sent once an attendee is in the room.
 *
 * Shared by the finish route (for an attendee whose address is already
 * proven) and by verification (for one who typed their own address and has
 * just opened the link). It goes through the orchestrator, so opt-outs,
 * bounces and unverified addresses are all handled in one place.
 */

import type { SupabaseClient } from "@supabase/supabase-js";

import { sendDashboardEmail } from "@/lib/email/send-dashboard";
import { resolveHostName } from "@/lib/organizer/host-name";
import { orchestrateEmailSend } from "@/lib/services/match-emails.service";

export async function sendDashboardReady(
  supabase: SupabaseClient,
  input: {
    attendeeId: string;
    eventId: string;
    /** The invited or typed address, used when there is no notification address. */
    email: string;
    name: string;
    fullName: string;
    notificationEmail: string | null;
    /** The session token the link carries. */
    sessionToken: string;
  },
): Promise<void> {
  const { data: eventBranding } = await supabase
    .from("events")
    .select(
      "name, logo_url, accent_color, organizer_id, host_name, sender_name, reply_to",
    )
    .eq("id", input.eventId)
    .single<{
      name: string;
      logo_url: string | null;
      accent_color: string | null;
      organizer_id: string;
      host_name: string | null;
      sender_name: string | null;
      reply_to: string | null;
    }>();

  let organizerName = resolveHostName(eventBranding?.host_name) ?? "the team";
  let organizerEmail: string | null = null;
  if (eventBranding?.organizer_id) {
    const { data: organizerProfile } = await supabase
      .from("users_profiles")
      .select("name, email, host_name")
      .eq("id", eventBranding.organizer_id)
      .single<{
        name: string | null;
        email: string;
        host_name: string | null;
      }>();
    organizerName =
      resolveHostName(
        eventBranding.host_name,
        organizerProfile?.host_name,
        organizerProfile?.name,
        organizerProfile?.email,
      ) ?? "the team";
    organizerEmail = organizerProfile?.email ?? null;
  }

  await orchestrateEmailSend(supabase, {
    attendeeId: input.attendeeId,
    emailType: "dashboard_ready",
    send: () =>
      sendDashboardEmail({
        to: input.notificationEmail ?? input.email,
        firstName: input.fullName.split(/\s+/)[0] ?? input.name,
        eventName: eventBranding?.name ?? "your event",
        eventId: input.eventId,
        token: input.sessionToken,
        organizerName,
        senderName: eventBranding?.sender_name ?? organizerName,
        replyTo: eventBranding?.reply_to ?? organizerEmail,
        organizerLogoUrl: eventBranding?.logo_url ?? null,
        organizerAccentColor: eventBranding?.accent_color ?? null,
      }),
  });
}
