import type { SupabaseClient } from "@supabase/supabase-js";

import { combineDescriptions, phraseForEmail } from "@/lib/ai/email-phrasing";
import {
  getGiverAttendeeId,
  getReceiverAttendeeId,
} from "@/lib/services/matches.service";
import type { Event, Match } from "@/types/entities";
import type { SendResult } from "./_transport";
import {
  sendConsolidatedMatchNotificationEmail,
  sendMatchNotificationEmail,
} from "./send-match-notification";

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
  occupation: string;
  photo_url: string | null;
}

interface DescriptionRow {
  description: string;
}

function firstName(full: string): string {
  return full.split(/\s+/)[0] ?? full;
}

/**
 * Resolve all data for the dreamer + giver match notification pair, run AI
 * phrasing in parallel, and send both emails. Returns a single SendResult, * `success: true` only when both deliveries succeed.
 */
export async function sendMatchNotificationPair(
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
      error:
        "Match is missing attendee references; cannot send match notification.",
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
      .select("attendee_id, full_name, occupation, photo_url")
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

  const giverProfile = profiles.find((p) => p.attendee_id === giverAttendeeId);
  const dreamerProfile = profiles.find(
    (p) => p.attendee_id === dreamerAttendeeId,
  );

  const giverFullName = giverProfile?.full_name ?? giver.name;
  const dreamerFullName = dreamerProfile?.full_name ?? dreamer.name;
  const giverOccupation =
    giverProfile?.occupation || "a member of this community";
  const dreamerOccupation =
    dreamerProfile?.occupation || "a member of this community";

  const giverFirst = firstName(giverFullName);
  const dreamerFirst = firstName(dreamerFullName);

  const dreamRaw = await loadDreamSource(admin, match, dreamerAttendeeId);
  const giveRaw = await loadGiveSource(admin, match, giverAttendeeId);

  const [
    dreamerDreamPhrase,
    dreamerGiveOfferPhrase,
    giverGivePhrase,
    giverDreamGoalPhrase,
  ] = await Promise.all([
    phraseForEmail({ raw: dreamRaw, context: "match_dreamer_dream" }),
    phraseForEmail({
      raw: giveRaw,
      context: "match_dreamer_give_offer",
      matchedFirstName: giverFirst,
    }),
    phraseForEmail({ raw: giveRaw, context: "match_giver_give" }),
    phraseForEmail({
      raw: dreamRaw,
      context: "match_giver_dream",
      matchedFirstName: dreamerFirst,
    }),
  ]);

  const [dreamerResult, giverResult] = await Promise.all([
    sendMatchNotificationEmail({
      version: "dreamer",
      to: dreamer.notification_email ?? dreamer.email,
      recipientFirstName: dreamerFirst,
      matchedFullName: giverFullName,
      matchedFirstName: giverFirst,
      matchedOccupation: giverOccupation,
      matchedPhotoUrl: giverProfile?.photo_url ?? null,
      eventName: event.name,
      eventId: event.id,
      token: dreamer.token,
      unsubscribeToken: dreamer.unsubscribe_token,
      organizerName,
      organizerLogoUrl: event.logoUrl,
      organizerAccentColor: event.accentColor,
      dreamPhrase: dreamerDreamPhrase,
      giveOfferPhrase: dreamerGiveOfferPhrase,
    }),
    sendMatchNotificationEmail({
      version: "giver",
      to: giver.notification_email ?? giver.email,
      recipientFirstName: giverFirst,
      matchedFullName: dreamerFullName,
      matchedFirstName: dreamerFirst,
      matchedOccupation: dreamerOccupation,
      matchedPhotoUrl: dreamerProfile?.photo_url ?? null,
      eventName: event.name,
      eventId: event.id,
      token: giver.token,
      unsubscribeToken: giver.unsubscribe_token,
      organizerName,
      organizerLogoUrl: event.logoUrl,
      organizerAccentColor: event.accentColor,
      givePhrase: giverGivePhrase,
      dreamGoalPhrase: giverDreamGoalPhrase,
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
      "One or both match notification emails failed to send.",
  };
}

export async function sendConsolidatedMatchNotificationPair(
  admin: SupabaseClient,
  matches: Match[],
  event: Pick<Event, "id" | "name" | "logoUrl" | "accentColor">,
  organizerName: string,
): Promise<SendResult> {
  if (matches.length === 0) {
    return { success: false, error: "No matches provided." };
  }

  const firstMatch = matches[0];
  const giverAttendeeId = getGiverAttendeeId(firstMatch);
  const dreamerAttendeeId = getReceiverAttendeeId(firstMatch);

  if (!giverAttendeeId || !dreamerAttendeeId) {
    return {
      success: false,
      error:
        "Match is missing attendee references; cannot send match notification.",
    };
  }

  const samePair = matches.every(
    (match) =>
      getGiverAttendeeId(match) === giverAttendeeId &&
      getReceiverAttendeeId(match) === dreamerAttendeeId,
  );
  if (!samePair) {
    return {
      success: false,
      error: "Consolidated notification requires one giver and one dreamer.",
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
      .select("attendee_id, full_name, occupation, photo_url")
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

  const giverProfile = profiles.find((p) => p.attendee_id === giverAttendeeId);
  const dreamerProfile = profiles.find(
    (p) => p.attendee_id === dreamerAttendeeId,
  );

  const giverFullName = giverProfile?.full_name ?? giver.name;
  const dreamerFullName = dreamerProfile?.full_name ?? dreamer.name;
  const giverOccupation =
    giverProfile?.occupation || "a member of this community";
  const dreamerOccupation =
    dreamerProfile?.occupation || "a member of this community";

  const reasons = await Promise.all(
    matches.map(async (match) => ({
      dreamText: await loadDreamSource(admin, match, dreamerAttendeeId),
      giveText: await loadGiveSource(admin, match, giverAttendeeId),
    })),
  );

  const [dreamerResult, giverResult] = await Promise.all([
    sendConsolidatedMatchNotificationEmail({
      version: "dreamer",
      to: dreamer.notification_email ?? dreamer.email,
      recipientFirstName: firstName(dreamerFullName),
      matchedFullName: giverFullName,
      matchedFirstName: firstName(giverFullName),
      matchedOccupation: giverOccupation,
      matchedPhotoUrl: giverProfile?.photo_url ?? null,
      eventName: event.name,
      eventId: event.id,
      token: dreamer.token,
      unsubscribeToken: dreamer.unsubscribe_token,
      organizerName,
      organizerLogoUrl: event.logoUrl,
      organizerAccentColor: event.accentColor,
      reasons,
    }),
    sendConsolidatedMatchNotificationEmail({
      version: "giver",
      to: giver.notification_email ?? giver.email,
      recipientFirstName: firstName(giverFullName),
      matchedFullName: dreamerFullName,
      matchedFirstName: firstName(dreamerFullName),
      matchedOccupation: dreamerOccupation,
      matchedPhotoUrl: dreamerProfile?.photo_url ?? null,
      eventName: event.name,
      eventId: event.id,
      token: giver.token,
      unsubscribeToken: giver.unsubscribe_token,
      organizerName,
      organizerLogoUrl: event.logoUrl,
      organizerAccentColor: event.accentColor,
      reasons,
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
      "One or both match notification emails failed to send.",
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
