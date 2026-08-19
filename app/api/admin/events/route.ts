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
  matchCount: number;
  createdAt: string;
  /** Most recent activity_log timestamp for this event (falls back to createdAt). */
  lastActivity: string;
  aiMatchSurfacingThreshold: number;
}

export interface PaginatedAdminEvents {
  events: AdminEvent[];
  total: number;
  page: number;
  limit: number;
}

export async function GET(
  request: NextRequest,
): Promise<NextResponse<ApiResponse<AdminEvent[] | PaginatedAdminEvents>>> {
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

  // Parse pagination & filter params
  const url = request.nextUrl;
  const paginated = url.searchParams.has("page");
  const page = Math.max(1, Number(url.searchParams.get("page")) || 1);
  const limit = Math.min(
    100,
    Math.max(1, Number(url.searchParams.get("limit")) || 20),
  );
  const search = (url.searchParams.get("search") ?? "").trim().toLowerCase();
  const status = url.searchParams.get("status") ?? "all";
  const sort = url.searchParams.get("sort") ?? "recent";

  // Fetch all events (we need to join with organizer data and filter, so fetch all then paginate)
  const { data: events, error } = await admin
    .from("events")
    .select(
      "id, name, status, tenant_id, organizer_id, created_at, ai_match_surfacing_threshold, event_attendees(count)",
    )
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json(
      { data: null, success: false, message: error.message },
      { status: 500 },
    );
  }

  const allEvents = events ?? [];
  const organizerIds = [
    ...new Set(allEvents.map((e: { organizer_id: string }) => e.organizer_id)),
  ];
  const eventIds = allEvents.map((e: { id: string }) => e.id);

  const [organizersRes, activityRes, matchCountsRes] = await Promise.all([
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
    eventIds.length
      ? admin
          .from("matches")
          .select("event_id")
          .neq("status", "deleted")
          .in("event_id", eventIds)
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

  // Match counts per event
  const matchCountMap = new Map<string, number>();
  for (const row of (matchCountsRes.data ?? []) as Array<{
    event_id: string;
  }>) {
    matchCountMap.set(row.event_id, (matchCountMap.get(row.event_id) ?? 0) + 1);
  }

  // Most-recent activity timestamp per event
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

  let result: AdminEvent[] = allEvents.map(
    (e: {
      id: string;
      name: string;
      status: string;
      tenant_id: string | null;
      organizer_id: string;
      created_at: string;
      ai_match_surfacing_threshold: number;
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
        matchCount: matchCountMap.get(e.id) ?? 0,
        createdAt: e.created_at,
        lastActivity: lastActivityMap.get(e.id) ?? e.created_at,
        aiMatchSurfacingThreshold: e.ai_match_surfacing_threshold ?? 75,
      };
    },
  );

  // If no pagination params, return all (backwards compatible for dashboard)
  if (!paginated) {
    return NextResponse.json({ data: result, success: true });
  }

  // Apply status filter
  if (status !== "all") {
    if (status === "closed") {
      result = result.filter((e) => !["active", "draft"].includes(e.status));
    } else {
      result = result.filter((e) => e.status === status);
    }
  }

  // Apply search filter
  if (search) {
    result = result.filter(
      (e) =>
        e.name.toLowerCase().includes(search) ||
        (e.organizerName?.toLowerCase().includes(search) ?? false) ||
        e.organizerEmail.toLowerCase().includes(search) ||
        (e.tenantId?.toLowerCase().includes(search) ?? false),
    );
  }

  // Apply sort
  result.sort((a, b) => {
    if (sort === "name") return a.name.localeCompare(b.name);
    if (sort === "attendees") return b.attendeeCount - a.attendeeCount;
    if (sort === "matches") return b.matchCount - a.matchCount;
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });

  const total = result.length;
  const start = (page - 1) * limit;
  const paged = result.slice(start, start + limit);

  return NextResponse.json({
    data: { events: paged, total, page, limit },
    success: true,
  });
}
