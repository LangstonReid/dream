import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { ApiResponse } from "@/types";

export interface AdminEventAttendee {
  id: string;
  name: string;
  email: string;
}

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function GET(
  _request: NextRequest,
  { params }: RouteParams,
): Promise<NextResponse<ApiResponse<AdminEventAttendee[]>>> {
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

  const { data: profile } = await supabase
    .from("users_profiles")
    .select("user_role")
    .eq("id", user.id)
    .single<{ user_role: string }>();

  if (profile?.user_role !== "super_admin") {
    return NextResponse.json(
      { data: null, success: false, message: "Forbidden" },
      { status: 403 },
    );
  }

  const { id: eventId } = await params;
  const admin = createAdminClient();

  const { data: attendees, error } = await admin
    .from("event_attendees")
    .select("id, name, email, attendee_profiles(full_name)")
    .eq("event_id", eventId)
    .order("name", { ascending: true });

  if (error) {
    return NextResponse.json(
      { data: null, success: false, message: error.message },
      { status: 500 },
    );
  }

  const result: AdminEventAttendee[] = (attendees ?? []).map(
    (a: {
      id: string;
      name: string;
      email: string;
      attendee_profiles?:
        | Array<{ full_name: string }>
        | { full_name: string }
        | null;
    }) => {
      const profile = Array.isArray(a.attendee_profiles)
        ? a.attendee_profiles[0]
        : a.attendee_profiles;
      return {
        id: a.id,
        name: profile?.full_name ?? a.name,
        email: a.email,
      };
    },
  );

  return NextResponse.json({ data: result, success: true });
}
