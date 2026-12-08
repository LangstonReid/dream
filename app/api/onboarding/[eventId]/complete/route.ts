import { after, type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { flaggedByModeration } from "@/lib/ai/moderation";
import { embedAttendeeSources } from "@/lib/ai-matching/embed";
import {
  ATTENDEE_COOKIE_MAX_AGE_S,
  attendeeCookieOptions,
  findAttendeeRow,
} from "@/lib/auth/attendee";
import {
  ensureAuthUser,
  logActivity,
  mintImmediateSession,
  sendAccountLink,
} from "@/lib/auth/person";
import { onboarding } from "@/lib/copy/onboarding";
import { notifyOnboardingComplete } from "@/lib/email/organizer-notifications";
import { parseComplete } from "@/lib/onboarding/complete-schema";
import { activityLogService } from "@/lib/services";
import { sendDashboardReady } from "@/lib/services/dashboard-ready.service";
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
  const notificationRaw =
    (formData.get("notificationEmail") as string | null)?.trim() || null;
  const demographicsRaw = formData.get("demographics") as string | null;
  let demographicsData: { race?: string; age?: string; location?: string } = {};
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

  let rawFields: { profile: unknown; dreams: unknown; gives: unknown };
  try {
    rawFields = {
      profile: JSON.parse(profileRaw),
      dreams: JSON.parse(dreamsRaw),
      gives: JSON.parse(givesRaw),
    };
  } catch {
    return NextResponse.json(
      { success: false, message: "Malformed JSON fields." },
      { status: 400 },
    );
  }
  const parsed = parseComplete(rawFields);
  if (!parsed.ok) {
    return NextResponse.json(
      { success: false, message: parsed.message },
      { status: 400 },
    );
  }
  const { profile, dreams, gives } = parsed.data;

  // Where notifications go when it is not the invited address. It is used as
  // a recipient, so it has to be a real address.
  const notificationEmail = notificationRaw
    ? z.string().email().max(254).safeParse(notificationRaw).data?.toLowerCase()
    : null;
  if (notificationRaw && !notificationEmail) {
    return NextResponse.json(
      { success: false, message: "That email does not look right." },
      { status: 400 },
    );
  }

  // ── 2. Validate token → fetch attendee ─────────────────────────────────────
  const { data: attendee } = await findAttendeeRow(eventId, token);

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

  if (
    await flaggedByModeration(
      [
        ...dreams.map((entry) => entry.description),
        ...gives.map((entry) => entry.description),
        // These go into the matching text too, so they are checked as well.
        profile.occupation,
        profile.oneLiner,
      ].filter((text): text is string => Boolean(text)),
    )
  ) {
    return NextResponse.json(
      { success: false, message: onboarding.flow.text_not_accepted },
      { status: 422 },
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
      { success: false, message: MATCH_STATE_MESSAGES.closedBlocked },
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
    // Photo upload failure is non-fatal, proceed without photo
  } else if (profile.existingPhotoUrl) {
    // Returning attendee reused their prior photo, store the URL as-is.
    photoUrl = profile.existingPhotoUrl;
  }

  // ── 4. Insert attendee_profiles ────────────────────────────────────────────
  const oneLiner = profile.oneLiner ?? "";
  const phone = profile.phone ?? "";
  const { error: profileError } = await supabase
    .from("attendee_profiles")
    .insert({
      attendee_id: attendee.id,
      event_id: eventId,
      full_name: profile.fullName,
      occupation: profile.occupation ?? "",
      photo_url: photoUrl,
      personal_link: profile.personalLink,
      one_liner: oneLiner || null,
      phone: phone || null,
      linkedin: profile.linkedin,
      instagram: profile.instagram,
      city: profile.city,
      country: profile.country,
    })
    .select()
    .single<DbAttendeeProfile>();

  if (profileError) {
    return NextResponse.json(
      { success: false, message: "Failed to save profile." },
      { status: 500 },
    );
  }

  // Optional demographics live in their own table with no organizer read
  // policy; organizers only ever see room totals through an RPC.
  const clean = (v?: string) => {
    const t = v?.trim().slice(0, 100);
    return t && t !== "Prefer not to say" ? t : null;
  };
  const race = clean(demographicsData.race);
  const age = clean(demographicsData.age);
  const location = clean(demographicsData.location);
  if (race || age || location) {
    await supabase
      .from("attendee_demographics")
      .upsert(
        { attendee_id: attendee.id, event_id: eventId, race, age, location },
        { onConflict: "attendee_id" },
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
      category: d.category,
      tags: d.tags,
      details: d.details,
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
      category: g.category,
      tags: g.tags,
      details: g.details,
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

  // ── 8. Rotate the invite token into a 30-day session token ─────────────────
  // The invite token was single-purpose. Issue a fresh one, set it as the
  // HttpOnly attendee cookie on this response, and use it in the dashboard
  // email so links keep working. Previously this step expired the token and
  // then emailed it, which only worked because expiry was not enforced.
  const sessionToken = crypto.randomUUID();
  const sessionExpiresAt = new Date(
    Date.now() + ATTENDEE_COOKIE_MAX_AGE_S * 1000,
  ).toISOString();
  await supabase
    .from("event_attendees")
    .update({ token: sessionToken, token_expires_at: sessionExpiresAt })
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

  // ── 10. Emails and matching, only once the address is proven ───────────────
  // A guest who typed their own address on the shared link is pending: their
  // entries are saved but inert. No dashboard email (its link carries the
  // session token this browser holds), no embeddings (so matching cannot pick
  // them up), and nothing tied to an account until the emailed link is opened.
  // Verification does all of it then; see attendee-verification.service.
  const verified = attendee.email_verified;
  if (verified) {
    await sendDashboardReady(supabase, {
      attendeeId: attendee.id,
      eventId,
      email: attendee.email,
      name: attendee.name,
      fullName: profile.fullName,
      notificationEmail: notificationEmail ?? null,
      sessionToken,
    });

    // Embeddings are computed at save time so matching runs start from
    // retrieval. The attendee does not wait on this.
    after(async () => {
      try {
        await embedAttendeeSources(supabase, eventId, attendee.id);
      } catch (err) {
        console.error("Embedding at onboarding failed:", err);
      }
    });

    // Tell the event's organizers, if they asked to hear about it. Only a
    // verified attendee counts, so a pending one is announced when verified.
    after(() => notifyOnboardingComplete(eventId, attendee.id));
  }

  // ── 11. The Dream account ──────────────────────────────────────────────────
  // Finishing onboarding is what creates (or attaches to) the person's Dream
  // account. An organizer-invited attendee proved their email by opening the
  // invite, so they get a session token right now and land on Home without
  // an email step. A public-join attendee typed their own email, so their
  // session comes from the link we send.
  let tokenHash: string | null = null;
  let accountEmail = attendee.email.toLowerCase();
  try {
    if (verified) {
      const person = await ensureAuthUser(accountEmail, profile.fullName);
      accountEmail = person.email;
      await supabase
        .from("people")
        .update({
          last_event_id: eventId,
          first_event_id: person.first_event_id ?? eventId,
          display_name: person.display_name ?? profile.fullName,
          phone: person.phone ?? (phone || null),
        })
        .eq("id", person.id);
      if (!attendee.person_id) {
        await supabase
          .from("event_attendees")
          .update({ person_id: person.id })
          .eq("id", attendee.id);
      }
      await logActivity(person.id, eventId, "joined");
      tokenHash = await mintImmediateSession(person.email);
    } else {
      // Only the link, which goes to the inbox that owns the address. Nothing
      // about the person's account is touched until it is opened.
      await sendAccountLink(accountEmail, "signin", `/home?from=${eventId}`);
    }
  } catch (err) {
    // The event side is complete. Account creation failing must not undo it;
    // the attendee can still sign in from dream.inc later.
    console.error("Account creation after onboarding failed:", err);
  }

  const response = NextResponse.json({
    success: true,
    message: "You're all set! Your profile is live.",
    tokenHash,
    accountEmail,
    next: `/home?from=${eventId}`,
  });
  const { name: cookieName, ...cookieOptions } = attendeeCookieOptions(eventId);
  response.cookies.set(cookieName, sessionToken, cookieOptions);
  return response;
}
