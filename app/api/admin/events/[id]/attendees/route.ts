import { cookies } from "next/headers";
import { type NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { ApiResponse } from "@/types";

export interface AdminEventAttendee {
  id: string;
  name: string;
  email: string;
  dreams: Array<{ id: string; description: string }>;
  gives: Array<{ id: string; description: string }>;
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

  const [attendeesResult, dreamsResult, givesResult] = await Promise.all([
    admin
      .from("event_attendees")
      .select("id, name, email, attendee_profiles(full_name)")
      .eq("event_id", eventId)
      .order("name", { ascending: true }),
    admin
      .from("dreams")
      .select("id, attendee_id, description")
      .eq("event_id", eventId),
    admin
      .from("gives")
      .select("id, attendee_id, description")
      .eq("event_id", eventId),
  ]);

  if (attendeesResult.error || dreamsResult.error || givesResult.error) {
    return NextResponse.json(
      {
        data: null,
        success: false,
        message:
          attendeesResult.error?.message ??
          dreamsResult.error?.message ??
          givesResult.error?.message ??
          "Failed to load attendees.",
      },
      { status: 500 },
    );
  }

  const dreamsByAttendee = new Map<
    string,
    Array<{ id: string; description: string }>
  >();
  for (const dream of dreamsResult.data ?? []) {
    if (!dream.attendee_id) continue;
    const list = dreamsByAttendee.get(dream.attendee_id) ?? [];
    list.push({ id: dream.id, description: dream.description });
    dreamsByAttendee.set(dream.attendee_id, list);
  }
  const givesByAttendee = new Map<
    string,
    Array<{ id: string; description: string }>
  >();
  for (const give of givesResult.data ?? []) {
    if (!give.attendee_id) continue;
    const list = givesByAttendee.get(give.attendee_id) ?? [];
    list.push({ id: give.id, description: give.description });
    givesByAttendee.set(give.attendee_id, list);
  }

  const result: AdminEventAttendee[] = (attendeesResult.data ?? []).map(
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
        dreams: dreamsByAttendee.get(a.id) ?? [],
        gives: givesByAttendee.get(a.id) ?? [],
      };
    },
  );

  return NextResponse.json({ data: result, success: true });
}
