import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { ApiResponse } from "@/types";

interface RecentUser {
  id: string;
  name: string | null;
  email: string;
  userRole: string;
  createdAt: string;
}

interface RecentEvent {
  id: string;
  name: string;
  status: string;
  attendeeCount: number;
  createdAt: string;
}

interface AdminStats {
  totalUsers: number;
  activeEvents: number;
  totalMatches: number;
  totalAttendees: number;
  recentUsers: RecentUser[];
  recentEvents: RecentEvent[];
}

export async function GET(
  _request: NextRequest,
): Promise<NextResponse<ApiResponse<AdminStats>>> {
  // Auth + role check via session client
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

  // All subsequent queries use the admin client (cross-tenant)
  const admin = createAdminClient();

  const [
    usersCountRes,
    activeEventsCountRes,
    matchesCountRes,
    attendeesCountRes,
    recentUsersRes,
    recentEventsRes,
  ] = await Promise.all([
    admin.from("users_profiles").select("id", { count: "exact", head: true }),
    admin
      .from("events")
      .select("id", { count: "exact", head: true })
      .eq("status", "active"),
    admin
      .from("matches")
      .select("id", { count: "exact", head: true })
      .neq("status", "deleted"),
    admin.from("event_attendees").select("id", { count: "exact", head: true }),
    admin
      .from("users_profiles")
      .select("id, name, email, user_role, created_at")
      .order("created_at", { ascending: false })
      .limit(5),
    admin
      .from("events")
      .select("id, name, status, created_at, event_attendees(count)")
      .order("created_at", { ascending: false })
      .limit(5),
  ]);

  const recentUsers: RecentUser[] = (recentUsersRes.data ?? []).map(
    (u: {
      id: string;
      name: string | null;
      email: string;
      user_role: string;
      created_at: string;
    }) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      userRole: u.user_role,
      createdAt: u.created_at,
    }),
  );

  const recentEvents: RecentEvent[] = (recentEventsRes.data ?? []).map(
    (e: {
      id: string;
      name: string;
      status: string;
      created_at: string;
      event_attendees?: Array<{ count: number }>;
    }) => ({
      id: e.id,
      name: e.name,
      status: e.status,
      attendeeCount: e.event_attendees?.[0]?.count ?? 0,
      createdAt: e.created_at,
    }),
  );

  return NextResponse.json({
    data: {
      totalUsers: usersCountRes.count ?? 0,
      activeEvents: activeEventsCountRes.count ?? 0,
      totalMatches: matchesCountRes.count ?? 0,
      totalAttendees: attendeesCountRes.count ?? 0,
      recentUsers,
      recentEvents,
    },
    success: true,
  });
}
