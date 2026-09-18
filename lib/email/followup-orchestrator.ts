import type { SupabaseClient } from "@supabase/supabase-js";

import { combineDescriptions, phraseForEmail } from "@/lib/ai/email-phrasing";
import {
  getGiverAttendeeId,
  getReceiverAttendeeId,
} from "@/lib/services/matches.service";
import type { Match } from "@/types/entities";
import type { SendResult } from "./_transport";
import { sendFollowupEmail } from "./send-followup";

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
  full_name: string | null;
  occupation: string | null;
  photo_url: string | null;
}

interface DescriptionRow {
  description: string;
}

function firstName(full: string): string {
  return full.split(/\s+/)[0] ?? full;
}

interface PrepareInput {
  match: Match;
  eventName: string;
  organizerName: string;
}

interface PreparedRecipient {
  attendeeId: string;
  send: () => Promise<SendResult>;
}

/**
 * Prepare per-recipient send closures for the dreamer + giver pair on a match.
 * The caller orchestrates dedup/logging via orchestrateEmailSend so the two
 * recipients can be tracked separately even though they share a matchId.
 */
export async function prepareFollowupSends(
  admin: SupabaseClient,
  input: PrepareInput,
): Promise<{
  dreamer: PreparedRecipient | null;
  giver: PreparedRecipient | null;
  reason?: string;
}> {
  const { match } = input;
  const dreamerId = getReceiverAttendeeId(match);
  const giverId = getGiverAttendeeId(match);

  if (!dreamerId || !giverId) {
    return {
      dreamer: null,
      giver: null,
      reason: "Match is missing attendee references.",
    };
  }

  const [attendeesRes, profilesRes] = await Promise.all([
    admin
      .from("event_attendees")
      .select(
        "id, name, email, notification_email, token, unsubscribe_token, email_opt_out_at, email_bounced_at",
      )
      .in("id", [dreamerId, giverId])
      .returns<AttendeeRow[]>(),
    admin
      .from("attendee_profiles")
      .select("attendee_id, full_name, occupation, photo_url")
      .in("attendee_id", [dreamerId, giverId])
      .returns<ProfileRow[]>(),
  ]);

  const attendees = attendeesRes.data ?? [];
  const profiles = profilesRes.data ?? [];

  const dreamer = attendees.find((a) => a.id === dreamerId);
  const giver = attendees.find((a) => a.id === giverId);
  if (!dreamer || !giver) {
    return {
      dreamer: null,
      giver: null,
      reason: "Could not load attendee records.",
    };
  }

  const dreamerProfile = profiles.find((p) => p.attendee_id === dreamerId);
  const giverProfile = profiles.find((p) => p.attendee_id === giverId);

  const dreamerFullName = dreamerProfile?.full_name ?? dreamer.name;
  const giverFullName = giverProfile?.full_name ?? giver.name;

  const dreamerFirst = firstName(dreamerFullName);
  const giverFirst = firstName(giverFullName);

  const dreamerOccupation =
    dreamerProfile?.occupation || "Member of this community";
  const giverOccupation =
    giverProfile?.occupation || "Member of this community";

  const dreamRaw = await loadDreamSource(admin, match, dreamerId);
  const giveRaw = await loadGiveSource(admin, match, giverId);

  const [dreamLabel, giveLabel] = await Promise.all([
    phraseForEmail({ raw: dreamRaw, context: "followup_dream_label" }),
    phraseForEmail({ raw: giveRaw, context: "followup_give_label" }),
  ]);

  return {
    dreamer: {
      attendeeId: dreamerId,
      send: () =>
        sendFollowupEmail({
          version: "dreamer",
          to: dreamer.notification_email ?? dreamer.email,
          recipientFirstName: dreamerFirst,
          matchFirstName: giverFirst,
          matchFullName: giverFullName,
          matchOccupation: giverOccupation,
          matchPhotoUrl: giverProfile?.photo_url ?? null,
          eventName: input.eventName,
          matchId: match.id,
          attendeeToken: dreamer.token,
          organizerName: input.organizerName,
          dreamLabel,
        }),
    },
    giver: {
      attendeeId: giverId,
      send: () =>
        sendFollowupEmail({
          version: "giver",
          to: giver.notification_email ?? giver.email,
          recipientFirstName: giverFirst,
          matchFirstName: dreamerFirst,
          matchFullName: dreamerFullName,
          matchOccupation: dreamerOccupation,
          matchPhotoUrl: dreamerProfile?.photo_url ?? null,
          eventName: input.eventName,
          matchId: match.id,
          attendeeToken: giver.token,
          organizerName: input.organizerName,
          giveLabel,
        }),
    },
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

async function loadGiveSource(
  admin: SupabaseClient,
  match: Match,
  giverAttendeeId: string,
): Promise<string> {
  if (match.giveId) {
    const { data } = await admin
      .from("gives")
      .select("description")
      .eq("id", match.giveId)
      .single<DescriptionRow>();
    if (data?.description) return data.description;
  }
  const { data } = await admin
    .from("gives")
    .select("description")
    .eq("attendee_id", giverAttendeeId)
    .eq("event_id", match.eventId)
    .returns<DescriptionRow[]>();
  return combineDescriptions(data ?? []);
}
