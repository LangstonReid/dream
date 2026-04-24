import { type NextRequest, NextResponse } from "next/server";
import { activityLogService, attendeesService } from "@/lib/services";
import { createAdminClient } from "@/lib/supabase/admin";
import type { ApiResponse } from "@/types";
import type { DbAttendee } from "@/types/database";
import { ACTIVITY_ACTIONS, type AttendeeProfile } from "@/types/entities";

interface RouteParams {
  params: Promise<{ eventId: string }>;
}

const ACCEPTED_PHOTO_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_PHOTO_SIZE = 5 * 1024 * 1024; // 5 MB

export async function PATCH(
  request: NextRequest,
  { params }: RouteParams,
): Promise<NextResponse<ApiResponse<AttendeeProfile>>> {
  const { eventId } = await params;

  // ── 1. Parse multipart form data ──────────────────────────────────────────
  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { data: null, success: false, message: "Invalid form data." },
      { status: 400 },
    );
  }

  const token = formData.get("token") as string | null;
  const fullName = formData.get("fullName") as string | null;
  const occupation = formData.get("occupation") as string | null;
  const personalLinkRaw = formData.get("personalLink") as string | null;
  const oneLinerRaw = formData.get("oneLiner") as string | null;
  const phoneRaw = formData.get("phone") as string | null;
  const photo = formData.get("photo") as File | null;

  if (!token || !fullName || !occupation) {
    return NextResponse.json(
      {
        data: null,
        success: false,
        message: "token, fullName, and occupation are required.",
      },
      { status: 400 },
    );
  }

  if (fullName.trim().length < 2) {
    return NextResponse.json(
      {
        data: null,
        success: false,
        message: "Full name must be at least 2 characters.",
      },
      { status: 400 },
    );
  }

  const personalLink = personalLinkRaw?.trim() ?? "";
  if (personalLink && !personalLink.startsWith("https://")) {
    return NextResponse.json(
      {
        data: null,
        success: false,
        message: "Personal link must start with https://",
      },
      { status: 400 },
    );
  }

  const oneLiner = oneLinerRaw?.trim() ?? "";
  if (oneLiner.length > 160) {
    return NextResponse.json(
      {
        data: null,
        success: false,
        message: "One-liner must be 160 characters or fewer.",
      },
      { status: 400 },
    );
  }

  const phone = phoneRaw?.trim() ?? "";
  if (phone.length > 40) {
    return NextResponse.json(
      {
        data: null,
        success: false,
        message: "Phone number seems too long. Please double-check.",
      },
      { status: 400 },
    );
  }

  // ── 2. Token-authenticate the caller ──────────────────────────────────────
  const admin = createAdminClient();
  const { data: attendee } = await admin
    .from("event_attendees")
    .select("*")
    .eq("event_id", eventId)
    .eq("token", token)
    .single<DbAttendee>();

  if (!attendee || !attendee.onboarding_completed) {
    return NextResponse.json(
      { data: null, success: false, message: "Unauthorized" },
      { status: 401 },
    );
  }

  // ── 3. Optional photo upload ──────────────────────────────────────────────
  let photoUrl: string | undefined;
  if (photo && photo.size > 0) {
    if (!ACCEPTED_PHOTO_TYPES.has(photo.type)) {
      return NextResponse.json(
        {
          data: null,
          success: false,
          message: "Only JPG, PNG, and WEBP photos are supported.",
        },
        { status: 400 },
      );
    }
    if (photo.size > MAX_PHOTO_SIZE) {
      return NextResponse.json(
        {
          data: null,
          success: false,
          message: "Profile photo must be under 5 MB.",
        },
        { status: 400 },
      );
    }

    const ext = photo.name.split(".").pop() ?? "jpg";
    const path = `${attendee.id}/${Date.now()}.${ext}`;
    const buffer = Buffer.from(await photo.arrayBuffer());

    const { error: uploadError } = await admin.storage
      .from("attendee-photos")
      .upload(path, buffer, { contentType: photo.type, upsert: true });

    if (uploadError) {
      return NextResponse.json(
        {
          data: null,
          success: false,
          message: "Failed to upload profile photo. Please try again.",
        },
        { status: 500 },
      );
    }

    const { data: urlData } = admin.storage
      .from("attendee-photos")
      .getPublicUrl(path);
    photoUrl = urlData.publicUrl;
  }

  // ── 4. Update profile row ─────────────────────────────────────────────────
  const { data: updated, error: updateError } =
    await attendeesService.updateAttendeeProfile(admin, attendee.id, {
      full_name: fullName.trim(),
      occupation,
      personal_link: personalLink || null,
      one_liner: oneLiner || null,
      phone: phone || null,
      ...(photoUrl ? { photo_url: photoUrl } : {}),
    });

  if (updateError || !updated) {
    return NextResponse.json(
      {
        data: null,
        success: false,
        message: updateError ?? "Failed to update profile.",
      },
      { status: 500 },
    );
  }

  await activityLogService.logActivity(admin, {
    eventId,
    attendeeId: attendee.id,
    action: ACTIVITY_ACTIONS.ATTENDEE_PROFILE_UPDATED,
    metadata: {
      fieldsChanged: [
        "fullName",
        "occupation",
        "personalLink",
        ...(photoUrl ? ["photoUrl"] : []),
      ],
    },
  });

  return NextResponse.json({
    data: updated,
    success: true,
    message: "Profile updated.",
  });
}
