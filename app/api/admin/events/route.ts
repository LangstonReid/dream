import { cookies } from "next/headers";
import { type NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { ApiResponse } from "@/types";

export interface AdminEvent {
  id: string;
  name: string;
  status: string;
  tenantId: string | null;
  organizerName: string | null;
  organizerEmail: string;
  attendeeCount: number;
  createdAt: string;
  /** Most recent activity_log timestamp for this event (falls back to createdAt). */
  lastActivity: string;
}

export async function GET(
  _request: NextRequest,
): Promise<NextResponse<ApiResponse<AdminEvent[]>>> {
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

  const { data: events, error } = await admin
    .from("events")
    .select(
      "id, name, status, tenant_id, organizer_id, created_at, event_attendees(count)",
    )
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json(
      { data: null, success: false, message: error.message },
      { status: 500 },
    );
  }

  const organizerIds = [
    ...new Set(
      (events ?? []).map((e: { organizer_id: string }) => e.organizer_id),
    ),
  ];
  const eventIds = (events ?? []).map((e: { id: string }) => e.id);

  const [organizersRes, activityRes] = await Promise.all([
    organizerIds.length
      ? admin
          .from("users_profiles")
          .select("id, name, email")
          .in("id", organizerIds)
      : Promise.resolve({ data: [] }),
    eventIds.length
      ? admin
          .from("activity_log")
          .select("event_id, created_at")
          .in("event_id", eventIds)
          .order("created_at", { ascending: false })
      : Promise.resolve({ data: [] }),
  ]);

  const organizerMap = new Map(
    (
      (organizersRes.data ?? []) as Array<{
        id: string;
        name: string | null;
        email: string;
      }>
    ).map((o) => [o.id, o]),
  );

  // Most-recent activity timestamp per event. Rows come back ordered DESC, so
  // the first hit per event_id wins.
  const lastActivityMap = new Map<string, string>();
  for (const row of (activityRes.data ?? []) as Array<{
    event_id: string | null;
    created_at: string;
  }>) {
    if (!row.event_id) continue;
    if (!lastActivityMap.has(row.event_id)) {
      lastActivityMap.set(row.event_id, row.created_at);
    }
  }

  const result: AdminEvent[] = (events ?? []).map(
    (e: {
      id: string;
      name: string;
      status: string;
      tenant_id: string | null;
      organizer_id: string;
      created_at: string;
      event_attendees?: Array<{ count: number }>;
    }) => {
      const org = organizerMap.get(e.organizer_id);
      return {
        id: e.id,
        name: e.name,
        status: e.status,
        tenantId: e.tenant_id,
        organizerName: org?.name ?? null,
        organizerEmail: org?.email ?? "",
        attendeeCount: e.event_attendees?.[0]?.count ?? 0,
        createdAt: e.created_at,
        lastActivity: lastActivityMap.get(e.id) ?? e.created_at,
      };
    },
  );

  return NextResponse.json({ data: result, success: true });
}
