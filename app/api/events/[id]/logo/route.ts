/**
 * Uploads an event's logo (FR-CUS-4).
 *
 * Takes a PNG, SVG or JPG up to 1MB, checks what the file really is, and
 * returns the public address the customization is allowed to point at. It does
 * not publish anything: the logo only reaches attendees when the organizer
 * saves the customization.
 */

import { type NextRequest, NextResponse } from "next/server";

import { requireOrganizer } from "@/lib/auth";
import { eventSetup as copy } from "@/lib/copy/event-setup";
import {
  detectLogoType,
  isSafeSvg,
  MAX_LOGO_BYTES,
} from "@/lib/organizer/logo-file";
import { createAdminClient } from "@/lib/supabase/admin";

interface RouteParams {
  params: Promise<{ id: string }>;
}

const BUCKET = "cover-images";

const refuse = (message: string, status = 400) =>
  NextResponse.json({ data: null, success: false, message }, { status });

export async function POST(
  request: NextRequest,
  { params }: RouteParams,
): Promise<NextResponse> {
  const { id } = await params;
  const auth = await requireOrganizer(id);
  if (!auth.ok) return auth.response;

  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return refuse(copy.logo.unreadable);
  if (file.size > MAX_LOGO_BYTES) return refuse(copy.logo.too_large);

  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = detectLogoType(bytes);
  if (!type) return refuse(copy.logo.wrong_type);
  if (type.ext === "svg" && !isSafeSvg(new TextDecoder().decode(bytes)))
    return refuse(copy.logo.unsafe_svg);

  const path = `events/${id}/logo-${crypto.randomUUID()}.${type.ext}`;
  const admin = createAdminClient();
  const { error } = await admin.storage
    .from(BUCKET)
    .upload(path, bytes, { contentType: type.mime });
  if (error) return refuse(copy.logo.upload_failed, 500);

  const {
    data: { publicUrl },
  } = admin.storage.from(BUCKET).getPublicUrl(path);
  return NextResponse.json({ data: { url: publicUrl }, success: true });
}
