import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { ApiResponse } from "@/types";

export async function POST(
  request: NextRequest,
): Promise<NextResponse<ApiResponse<{ url: string }>>> {
  // Verify the user is authenticated
  const supabase = createClient(cookies());
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json(
      { data: null, success: false, message: "Unauthorized" },
      { status: 401 },
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { data: null, success: false, message: "Invalid request body" },
      { status: 400 },
    );
  }

  const file = formData.get("file") as File | null;
  if (!file) {
    return NextResponse.json(
      { data: null, success: false, message: "No file provided" },
      { status: 400 },
    );
  }

  if (file.size > 5 * 1024 * 1024) {
    return NextResponse.json(
      { data: null, success: false, message: "File must be under 5 MB" },
      { status: 400 },
    );
  }

  const allowed = ["image/png", "image/jpeg", "image/webp"];
  if (!allowed.includes(file.type)) {
    return NextResponse.json(
      {
        data: null,
        success: false,
        message: "Only PNG, JPG, and WEBP are allowed",
      },
      { status: 400 },
    );
  }

  const ext = file.name.split(".").pop() ?? "jpg";
  const path = `events/${crypto.randomUUID()}.${ext}`;
  const buffer = Buffer.from(await file.arrayBuffer());

  const admin = createAdminClient();
  const { error } = await admin.storage
    .from("cover-images")
    .upload(path, buffer, { contentType: file.type });

  if (error) {
    return NextResponse.json(
      { data: null, success: false, message: error.message },
      { status: 500 },
    );
  }

  const {
    data: { publicUrl },
  } = admin.storage.from("cover-images").getPublicUrl(path);

  return NextResponse.json({ data: { url: publicUrl }, success: true });
}
