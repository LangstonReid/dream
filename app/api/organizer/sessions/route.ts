import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { requireOrganizerAccount } from "@/lib/auth";
import { deviceLabel } from "@/lib/organizer/device-label";
import { createClient } from "@/lib/supabase/server";

/** The organizer's signed-in devices. Only their own sessions are returned. */

export interface OrganizerSession {
  id: string;
  device: string;
  lastActive: string;
  isCurrent: boolean;
}

export async function GET(): Promise<NextResponse> {
  const auth = await requireOrganizerAccount();
  if (!auth.ok) return auth.response;

  const supabase = createClient(cookies());
  const { data, error } = await supabase.rpc("my_sessions");
  if (error) {
    return NextResponse.json(
      { data: null, success: false, message: "Could not load your devices." },
      { status: 500 },
    );
  }
  const sessions: OrganizerSession[] = (data ?? []).map((row) => ({
    id: row.id,
    device: deviceLabel(row.user_agent),
    lastActive: row.last_active,
    isCurrent: row.is_current,
  }));
  return NextResponse.json({ data: sessions, success: true });
}
