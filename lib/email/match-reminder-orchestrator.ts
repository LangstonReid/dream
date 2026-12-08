import type { SupabaseClient } from "@supabase/supabase-js";

import { combineDescriptions, phraseForEmail } from "@/lib/ai/email-phrasing";
import {
  getGiverAttendeeId,
  getReceiverAttendeeId,
} from "@/lib/services/matches.service";
import type { Event, Match } from "@/types/entities";
import type { SendResult } from "./_transport";
import { sendMatchReminderEmail } from "./send-match-reminder";

interface AttendeeRow {
  id: string;
  name: string;
  email: string;
  notification_email: string | null;
  token: string;
  unsubscribe_token: string;
  email_opt_out_at: string | null;
  email_bounced_at: string | null;
}

interface ProfileRow {
  attendee_id: string;
  full_name: string;
}

interface DescriptionRow {
  description: string;
}

function firstName(full: string): string {
  return full.split(/\s+/)[0] ?? full;
}

/**
 * Send the dreamer + giver reminder pair. Both emails run in parallel after
 * data fetch and AI phrasing. Returns a single SendResult.
 */
export async function sendMatchReminderPair(
  admin: SupabaseClient,
  match: Match,
  event: Pick<Event, "id" | "name" | "logoUrl" | "accentColor">,
  organizerName: string,
): Promise<SendResult> {
  const giverAttendeeId = getGiverAttendeeId(match);
  const dreamerAttendeeId = getReceiverAttendeeId(match);

  if (!giverAttendeeId || !dreamerAttendeeId) {
    return {
      success: false,
      error: "Match is missing attendee references; cannot send reminder.",
    };
  }

  const [attendeesRes, profilesRes] = await Promise.all([
    admin
      .from("event_attendees")
      .select(
        "id, name, email, notification_email, token, unsubscribe_token, email_opt_out_at, email_bounced_at",
      )
      .in("id", [giverAttendeeId, dreamerAttendeeId])
      .returns<AttendeeRow[]>(),
    admin
      .from("attendee_profiles")
      .select("attendee_id, full_name")
      .in("attendee_id", [giverAttendeeId, dreamerAttendeeId])
      .returns<ProfileRow[]>(),
  ]);

  const attendees = attendeesRes.data ?? [];
  const profiles = profilesRes.data ?? [];

  const giver = attendees.find((a) => a.id === giverAttendeeId);
  const dreamer = attendees.find((a) => a.id === dreamerAttendeeId);
  if (!giver || !dreamer) {
    return { success: false, error: "Could not load attendee records." };
  }

  const giverFullName =
    profiles.find((p) => p.attendee_id === giverAttendeeId)?.full_name ??
    giver.name;
  const dreamerFullName =
    profiles.find((p) => p.attendee_id === dreamerAttendeeId)?.full_name ??
    dreamer.name;

  const dreamRaw = await loadDreamSource(admin, match, dreamerAttendeeId);

  const [dreamerPhrase, giverPhrase] = await Promise.all([
    phraseForEmail({ raw: dreamRaw, context: "reminder_dreamer_dream" }),
    phraseForEmail({
      raw: dreamRaw,
      context: "reminder_giver_dream",
      matchedFirstName: firstName(dreamerFullName),
    }),
  ]);

  const [dreamerResult, giverResult] = await Promise.all([
    sendMatchReminderEmail({
      version: "dreamer",
      to: dreamer.notification_email ?? dreamer.email,
      recipientFirstName: firstName(dreamerFullName),
      matchedFullName: giverFullName,
      eventName: event.name,
      eventId: event.id,
      token: dreamer.token,
      unsubscribeToken: dreamer.unsubscribe_token,
      organizerName,
      organizerLogoUrl: event.logoUrl,
      organizerAccentColor: event.accentColor,
      dreamPhrase: dreamerPhrase,
    }),
    sendMatchReminderEmail({
      version: "giver",
      to: giver.notification_email ?? giver.email,
      recipientFirstName: firstName(giverFullName),
      matchedFullName: dreamerFullName,
      eventName: event.name,
      eventId: event.id,
      token: giver.token,
      unsubscribeToken: giver.unsubscribe_token,
      organizerName,
      organizerLogoUrl: event.logoUrl,
      organizerAccentColor: event.accentColor,
      giveOfferPhrase: giverPhrase,
    }),
  ]);

  if (dreamerResult.success && giverResult.success) {
    return { success: true };
  }
  return {
    success: false,
    error:
      dreamerResult.error ??
      giverResult.error ??
      "One or both reminder emails failed to send.",
  };
}

async function loadDreamSource(
  admin: SupabaseClient,
  match: Match,
  dreamerAttendeeId: string,
): Promise<string> {
  if (match.dreamId) {
    const { data } = await admin
      .from("dreams")
      .select("description")
      .eq("id", match.dreamId)
      .single<DescriptionRow>();
    if (data?.description) return data.description;
  }
  const { data } = await admin
    .from("dreams")
    .select("description")
    .eq("attendee_id", dreamerAttendeeId)
    .eq("event_id", match.eventId)
    .returns<DescriptionRow[]>();
  return combineDescriptions(data ?? []);
}
