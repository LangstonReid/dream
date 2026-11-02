import { type NextRequest, NextResponse } from "next/server";

import { requireOrganizerAccount } from "@/lib/auth";
import { detectPhotoType, MAX_PHOTO_BYTES } from "@/lib/organizer/photo-file";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Upload the organizer's profile photo. PNG, JPEG or WEBP, 5 MB at most. The
 * type is read from the file's own bytes, never from what the browser says.
 */

export async function POST(request: NextRequest): Promise<NextResponse> {
  const auth = await requireOrganizerAccount();
  if (!auth.ok) return auth.response;

  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json(
      { data: null, success: false, message: "Choose a photo to upload." },
      { status: 400 },
    );
  }
  if (file.size > MAX_PHOTO_BYTES) {
    return NextResponse.json(
      { data: null, success: false, message: "The photo must be under 5 MB." },
      { status: 400 },
    );
  }
  const buffer = Buffer.from(await file.arrayBuffer());
  const type = detectPhotoType(buffer);
  if (!type) {
    return NextResponse.json(
      { data: null, success: false, message: "Use a PNG, JPG or WEBP photo." },
      { status: 400 },
    );
  }

  // The path and the stored type both come from the bytes and the session,
  // never from the file's own name or reported type.
  const path = `profiles/${auth.userId}/${crypto.randomUUID()}.${type.ext}`;
  const admin = createAdminClient();
  const { error } = await admin.storage
    .from("cover-images")
    .upload(path, buffer, { contentType: type.mime });
  if (error) {
    return NextResponse.json(
      { data: null, success: false, message: "Could not upload the photo." },
      { status: 500 },
    );
  }
  const {
    data: { publicUrl },
  } = admin.storage.from("cover-images").getPublicUrl(path);
  return NextResponse.json({ data: { url: publicUrl }, success: true });
}
