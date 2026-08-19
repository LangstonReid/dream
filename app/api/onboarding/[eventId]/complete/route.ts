import { type NextRequest, NextResponse } from "next/server";
import { sendDashboardEmail } from "@/lib/email/send-dashboard";
import { activityLogService } from "@/lib/services";
import { orchestrateEmailSend } from "@/lib/services/match-emails.service";
import { MATCH_STATE_MESSAGES } from "@/lib/services/match-state-machine";
import { createAdminClient } from "@/lib/supabase/admin";
import type { DbAttendee, DbAttendeeProfile } from "@/types/database";
import { ACTIVITY_ACTIONS } from "@/types/entities";

interface RouteParams {
  params: Promise<{ eventId: string }>;
}

export async function POST(req: NextRequest, { params }: RouteParams) {
  const { eventId } = await params;
  const supabase = createAdminClient();

  // ── 1. Parse multipart form data ───────────────────────────────────────────
  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return NextResponse.json(
      { success: false, message: "Invalid form data." },
      { status: 400 },
    );
  }

  const token = formData.get("token") as string | null;
  const profileRaw = formData.get("profile") as string | null;
  const dreamsRaw = formData.get("dreams") as string | null;
  const givesRaw = formData.get("gives") as string | null;
  const photo = formData.get("photo") as File | null;
  const notificationEmail =
    (formData.get("notificationEmail") as string | null)?.trim() || null;
  const demographicsRaw = formData.get("demographics") as string | null;
  let demographicsData: { ageRange?: string; race?: string; region?: string } =
    {};
  if (demographicsRaw) {
    try {
      demographicsData = JSON.parse(demographicsRaw);
    } catch {
      /* ignore */
    }
  }

  if (!token || !profileRaw || !dreamsRaw || !givesRaw) {
    return NextResponse.json(
      { success: false, message: "Missing required fields." },
      { status: 400 },
    );
  }

  let profile: {
    fullName: string;
    occupation?: string | null;
    personalLink?: string | null;
    oneLiner?: string | null;
    phone?: string | null;
    existingPhotoUrl?: string | null;
  };
  let dreams: { description: string; category: string; tags: string[] }[];
  let gives: { description: string; category: string; tags: string[] }[];
  try {
    profile = JSON.parse(profileRaw);
    dreams = JSON.parse(dreamsRaw);
    gives = JSON.parse(givesRaw);
  } catch {
    return NextResponse.json(
      { success: false, message: "Malformed JSON fields." },
      { status: 400 },
    );
  }

  // ── 2. Validate token → fetch attendee ─────────────────────────────────────
  const { data: attendee } = await supabase
    .from("event_attendees")
    .select("*")
    .eq("event_id", eventId)
    .eq("token", token)
    .single<DbAttendee>();

  if (!attendee) {
    return NextResponse.json(
      { success: false, message: "Invalid or expired token." },
      { status: 401 },
    );
  }
  if (attendee.onboarding_completed) {
    return NextResponse.json(
      { success: false, message: "Onboarding already completed." },
      { status: 409 },
    );
  }
  if (
    attendee.token_expires_at &&
    new Date(attendee.token_expires_at) < new Date()
  ) {
    return NextResponse.json(
      { success: false, message: "Invitation link has expired." },
      { status: 401 },
    );
  }

  // ── 2b. Reject onboarding for archived events; check cap otherwise ────────
  const { data: eventRow } = await supabase
    .from("events")
    .select("attendee_cap, status")
    .eq("id", eventId)
    .single<{ attendee_cap: number | null; status: string }>();

  if (eventRow?.status === "archived") {
    return NextResponse.json(
      { success: false, message: MATCH_STATE_MESSAGES.archiveBlocked },
      { status: 422 },
    );
  }

  if (eventRow?.attendee_cap !== null && eventRow?.attendee_cap !== undefined) {
    const { count: completedCount } = await supabase
      .from("event_attendees")
      .select("id", { count: "exact", head: true })
      .eq("event_id", eventId)
      .eq("onboarding_completed", true);

    if ((completedCount ?? 0) >= eventRow.attendee_cap) {
      return NextResponse.json(
        {
          success: false,
          message:
            "This event has reached its registration limit. Please contact the organizer.",
        },
        { status: 422 },
      );
    }
  }

  // ── 3. Upload photo if provided, else fall back to any existing URL ────────
  let photoUrl: string | null = null;
  if (photo && photo.size > 0) {
    const ext = photo.name.split(".").pop() ?? "jpg";
    const path = `${attendee.id}/${Date.now()}.${ext}`;
    const buffer = Buffer.from(await photo.arrayBuffer());

    const { error: uploadError } = await supabase.storage
      .from("attendee-photos")
      .upload(path, buffer, { contentType: photo.type, upsert: true });

    if (!uploadError) {
      const { data: urlData } = supabase.storage
        .from("attendee-photos")
        .getPublicUrl(path);
      photoUrl = urlData.publicUrl;
    }
    // Photo upload failure is non-fatal — proceed without photo
  } else if (profile.existingPhotoUrl) {
    // Returning attendee reused their prior photo — store the URL as-is.
    photoUrl = profile.existingPhotoUrl;
  }

  // ── 4. Insert attendee_profiles ────────────────────────────────────────────
  const oneLiner = profile.oneLiner?.trim() ?? "";
  const phone = profile.phone?.trim().slice(0, 40) ?? "";
  const { error: profileError } = await supabase
    .from("attendee_profiles")
    .insert({
      attendee_id: attendee.id,
      event_id: eventId,
      full_name: profile.fullName,
      occupation: profile.occupation ?? "",
      photo_url: photoUrl,
      personal_link: profile.personalLink || null,
      one_liner: oneLiner.slice(0, 160) || null,
      phone: phone || null,
      age_range: demographicsData.ageRange || null,
      race: demographicsData.race || null,
      region: demographicsData.region?.trim().slice(0, 100) || null,
    })
    .select()
    .single<DbAttendeeProfile>();

  if (profileError) {
    return NextResponse.json(
      { success: false, message: "Failed to save profile." },
      { status: 500 },
    );
  }

  // ── 5. Insert dreams ───────────────────────────────────────────────────────
  if (dreams.length > 0) {
    const dreamRows = dreams.map((d) => ({
      attendee_id: attendee.id,
      event_id: eventId,
      tenant_id: attendee.tenant_id,
      user_id: null,
      description: d.description,
      category: d.category || null,
      tags: d.tags,
    }));
    const { error: dreamsError } = await supabase
      .from("dreams")
      .insert(dreamRows);
    if (dreamsError) {
      return NextResponse.json(
        { success: false, message: "Failed to save Dreams." },
        { status: 500 },
      );
    }
  }

  // ── 6. Insert gives ────────────────────────────────────────────────────────
  if (gives.length > 0) {
    const giveRows = gives.map((g) => ({
      attendee_id: attendee.id,
      event_id: eventId,
      tenant_id: attendee.tenant_id,
      user_id: null,
      description: g.description,
      category: g.category || null,
      tags: g.tags,
    }));
    const { error: givesError } = await supabase.from("gives").insert(giveRows);
    if (givesError) {
      return NextResponse.json(
        { success: false, message: "Failed to save Gives." },
        { status: 500 },
      );
    }
  }

  // ── 7. Mark onboarding complete ────────────────────────────────────────────
  const { error: updateError } = await supabase
    .from("event_attendees")
    .update({
      onboarding_completed: true,
      onboarding_completed_at: new Date().toISOString(),
      ...(notificationEmail ? { notification_email: notificationEmail } : {}),
    })
    .eq("id", attendee.id);

  if (updateError) {
    return NextResponse.json(
      { success: false, message: "Failed to complete onboarding." },
      { status: 500 },
    );
  }

  // ── 8. Expire invite token (non-fatal) ─────────────────────────────────────
  await supabase
    .from("event_attendees")
    .update({ token_expires_at: new Date().toISOString() })
    .eq("id", attendee.id);

  // ── 9. Activity log: rollup entry attributed to the attendee ───────────────
  await activityLogService.logActivity(supabase, {
    eventId,
    attendeeId: attendee.id,
    action: ACTIVITY_ACTIONS.ATTENDEE_ONBOARDING_COMPLETED,
    metadata: {
      attendeeId: attendee.id,
      name: attendee.name,
      email: attendee.email,
      dreamCount: dreams.length,
      giveCount: gives.length,
      hasPhoto: !!photoUrl,
    },
  });

  // ── 10. Send + log dashboard email through the orchestrator ────────────────
  const { data: eventBranding } = await supabase
    .from("events")
    .select("name, logo_url, accent_color, organizer_id")
    .eq("id", eventId)
    .single<{
      name: string;
      logo_url: string | null;
      accent_color: string | null;
      organizer_id: string;
    }>();

  let organizerName = "the team";
  if (eventBranding?.organizer_id) {
    const { data: organizerProfile } = await supabase
      .from("users_profiles")
      .select("name, email")
      .eq("id", eventBranding.organizer_id)
      .single<{ name: string | null; email: string }>();
    organizerName =
      organizerProfile?.name ?? organizerProfile?.email ?? "the team";
  }

  await orchestrateEmailSend(supabase, {
    attendeeId: attendee.id,
    emailType: "dashboard_ready",
    send: () =>
      sendDashboardEmail({
        to: notificationEmail ?? attendee.email,
        firstName: profile.fullName.split(/\s+/)[0] ?? attendee.name,
        eventName: eventBranding?.name ?? "your event",
        eventId,
        token: attendee.token,
        organizerName,
        organizerLogoUrl: eventBranding?.logo_url ?? null,
        organizerAccentColor: eventBranding?.accent_color ?? null,
      }),
  });

  return NextResponse.json({
    success: true,
    message: "You're all set! Your profile is live.",
  });
}
