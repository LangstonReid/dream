import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { ApiResponse } from "@/types";

export interface AdminActivityItem {
  id: string;
  action: string;
  metadata: Record<string, unknown> | null;
  createdAt: string;
  eventName: string | null;
  actorName: string | null;
  actorEmail: string | null;
  actorKind: "organizer" | "attendee" | "system";
}

interface RawActivityRow {
  id: string;
  action: string;
  metadata: Record<string, unknown> | null;
  created_at: string;
  user_id: string | null;
  attendee_id: string | null;
  events: { name: string } | { name: string }[] | null;
}

export async function GET(
  _request: NextRequest,
): Promise<NextResponse<ApiResponse<AdminActivityItem[]>>> {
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

  const admin = createAdminClient();

  const { data, error } = await admin
    .from("activity_log")
    .select(`
      id,
      action,
      metadata,
      created_at,
      user_id,
      attendee_id,
      events ( name )
    `)
    .order("created_at", { ascending: false })
    .limit(50);

  if (error) {
    return NextResponse.json(
      { data: null, success: false, message: error.message },
      { status: 500 },
    );
  }

  const rows = (data ?? []) as RawActivityRow[];

  // Collect distinct user/attendee ids and resolve them in two batched lookups.
  const userIds = Array.from(
    new Set(rows.map((r) => r.user_id).filter((id): id is string => !!id)),
  );
  const attendeeIds = Array.from(
    new Set(rows.map((r) => r.attendee_id).filter((id): id is string => !!id)),
  );

  const [usersRes, attendeesRes] = await Promise.all([
    userIds.length > 0
      ? admin
          .from("users_profiles")
          .select("id, name, email")
          .in("id", userIds)
          .returns<{ id: string; name: string | null; email: string }[]>()
      : Promise.resolve({ data: [] }),
    attendeeIds.length > 0
      ? admin
          .from("event_attendees")
          .select("id, name, email")
          .in("id", attendeeIds)
          .returns<{ id: string; name: string; email: string }[]>()
      : Promise.resolve({ data: [] }),
  ]);

  const userMap = new Map(
    (usersRes.data ?? []).map((u) => [
      u.id,
      { name: u.name ?? u.email, email: u.email },
    ]),
  );
  const attendeeMap = new Map(
    (attendeesRes.data ?? []).map((a) => [
      a.id,
      { name: a.name, email: a.email },
    ]),
  );

  const items: AdminActivityItem[] = rows.map((row) => {
    const eventName = Array.isArray(row.events)
      ? (row.events[0]?.name ?? null)
      : (row.events?.name ?? null);

    let actorName: string | null = null;
    let actorEmail: string | null = null;
    let actorKind: AdminActivityItem["actorKind"] = "system";

    if (row.user_id) {
      const u = userMap.get(row.user_id);
      actorName = u?.name ?? null;
      actorEmail = u?.email ?? null;
      actorKind = "organizer";
    } else if (row.attendee_id) {
      const a = attendeeMap.get(row.attendee_id);
      actorName = a?.name ?? null;
      actorEmail = a?.email ?? null;
      actorKind = "attendee";
    }

    return {
      id: row.id,
      action: row.action,
      metadata: row.metadata,
      createdAt: row.created_at,
      eventName,
      actorName,
      actorEmail,
      actorKind,
    };
  });

  return NextResponse.json({ data: items, success: true });
}
