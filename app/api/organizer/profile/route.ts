import { cookies } from "next/headers";
import { type NextRequest, NextResponse } from "next/server";

import { requireOrganizerAccount } from "@/lib/auth";
import { ownedPhotoPath } from "@/lib/organizer/photo-file";
import {
  profilePhotoPrefix,
  profileUpdateSchema,
} from "@/lib/organizer/profile-schema";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

/**
 * The signed-in organizer's profile (SRS FR-PRO-1, FR-PRO-2), and the name of
 * the organization they belong to, which is read only: Dream sets it, an
 * organizer cannot change it.
 */

export interface OrganizerProfile {
  name: string;
  email: string;
  photoUrl: string | null;
  hostName: string | null;
  bio: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  personalLink: string | null;
  organization: { id: string; name: string } | null;
}

const COLUMNS =
  "name, email, photo_url, host_name, bio, contact_email, contact_phone, personal_link";

async function loadProfile(
  userId: string,
  organizationId: string | null,
): Promise<OrganizerProfile | null> {
  const admin = createAdminClient();
  const { data } = await admin
    .from("users_profiles")
    .select(COLUMNS)
    .eq("id", userId)
    .maybeSingle();
  if (!data) return null;
  let organization: OrganizerProfile["organization"] = null;
  if (organizationId) {
    const { data: org } = await admin
      .from("organizations")
      .select("id, name")
      .eq("id", organizationId)
      .maybeSingle();
    organization = org ?? null;
  }
  return {
    name: data.name ?? "",
    email: data.email,
    photoUrl: data.photo_url,
    hostName: data.host_name,
    bio: data.bio,
    contactEmail: data.contact_email,
    contactPhone: data.contact_phone,
    personalLink: data.personal_link,
    organization,
  };
}

export async function GET(): Promise<NextResponse> {
  const auth = await requireOrganizerAccount();
  if (!auth.ok) return auth.response;
  const data = await loadProfile(auth.userId, auth.organizationId);
  if (!data) {
    return NextResponse.json(
      { data: null, success: false, message: "Profile not found" },
      { status: 404 },
    );
  }
  return NextResponse.json({ data, success: true });
}

export async function PATCH(request: NextRequest): Promise<NextResponse> {
  const auth = await requireOrganizerAccount();
  if (!auth.ok) return auth.response;

  const parsed = profileUpdateSchema(auth.userId).safeParse(
    await request.json().catch(() => null),
  );
  if (!parsed.success) {
    return NextResponse.json(
      {
        data: null,
        success: false,
        message: parsed.error.issues[0]?.message ?? "Check the form.",
      },
      { status: 422 },
    );
  }
  const input = parsed.data;

  // The photo being replaced or removed, so its file can be cleaned up.
  const admin = createAdminClient();
  const { data: before } = await admin
    .from("users_profiles")
    .select("photo_url")
    .eq("id", auth.userId)
    .maybeSingle();

  // The organizer's own row, through their own session so row level security
  // still applies. Only the columns they may update are listed here.
  const supabase = createClient(cookies());
  const { error } = await supabase
    .from("users_profiles")
    .update({
      name: input.name,
      photo_url: input.photoUrl,
      host_name: input.hostName,
      bio: input.bio,
      contact_email: input.contactEmail,
      contact_phone: input.contactPhone,
      personal_link: input.personalLink,
    })
    .eq("id", auth.userId);
  if (error) {
    return NextResponse.json(
      { data: null, success: false, message: "Could not save your profile." },
      { status: 500 },
    );
  }

  // A replaced or removed photo is deleted from the bucket, so old photos do
  // not pile up in a public bucket. Only files this app stored for this
  // organizer are touched, and a failure here never fails the save.
  if (input.photoUrl !== undefined && input.photoUrl !== before?.photo_url) {
    const oldPath = ownedPhotoPath(
      before?.photo_url,
      profilePhotoPrefix(auth.userId),
    );
    if (oldPath) {
      const { error: removeError } = await admin.storage
        .from("cover-images")
        .remove([oldPath]);
      if (removeError) console.error("Could not remove old photo", removeError);
    }
  }

  const data = await loadProfile(auth.userId, auth.organizationId);
  return NextResponse.json({ data, success: true });
}
