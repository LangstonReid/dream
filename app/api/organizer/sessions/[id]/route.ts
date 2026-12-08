import { cookies } from "next/headers";
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { requireOrganizerAccount } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

/**
 * Sign out one device. The database function only deletes a session that
 * belongs to the caller. The device is signed out when its token next
 * refreshes, which can take up to an hour.
 */

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function DELETE(
  _request: NextRequest,
  { params }: RouteParams,
): Promise<NextResponse> {
  const auth = await requireOrganizerAccount();
  if (!auth.ok) return auth.response;

  const id = z
    .string()
    .uuid()
    .safeParse((await params).id);
  if (!id.success) {
    return NextResponse.json(
      { success: false, message: "Device not found." },
      { status: 404 },
    );
  }
  const supabase = createClient(cookies());
  const { data, error } = await supabase.rpc("revoke_my_session", {
    p_session_id: id.data,
  });
  if (error || !data) {
    return NextResponse.json(
      { success: false, message: "Device not found." },
      { status: 404 },
    );
  }
  return NextResponse.json({ success: true });
}
