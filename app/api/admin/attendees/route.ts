import { cookies } from "next/headers";
import { type NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { ApiResponse } from "@/types";

export interface AdminAttendee {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  occupation: string | null;
  photoUrl: string | null;
  personalLink: string | null;
  oneLiner: string | null;
  eventId: string;
  eventName: string;
  tenantId: string | null;
  dreams: {
    id: string;
    description: string;
    category: string | null;
    tags: string[] | null;
  }[];
  gives: {
    id: string;
    description: string;
    category: string | null;
    tags: string[] | null;
  }[];
  /** When this attendee record was created for the event. */
  createdAt: string;
  /** Most recent activity_log timestamp for this attendee, when one exists. */
  lastActivity: string | null;
  /** Active matches for this attendee event record. */
  activeMatchCount: number;
  /** Whether this attendee only has declined match history. */
  hasDeclinedMatches: boolean;
  /** Number of event records sharing this email. */
  eventRecordCount: number;
}

export interface AdminAttendeeEventOption {
  id: string;
  name: string;
}

export interface PaginatedAdminAttendees {
  attendees: AdminAttendee[];
  total: number;
  page: number;
  limit: number;
  eventOptions: AdminAttendeeEventOption[];
}

export async function GET(
  request: NextRequest,
): Promise<
  NextResponse<ApiResponse<AdminAttendee[] | PaginatedAdminAttendees>>
> {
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
  const url = request.nextUrl;
  const paginated = url.searchParams.has("page");
  const page = Math.max(1, Number(url.searchParams.get("page")) || 1);
  const limit = Math.min(
    100,
    Math.max(1, Number(url.searchParams.get("limit")) || 20),
  );
  const search = (url.searchParams.get("search") ?? "").trim().toLowerCase();
  const match = url.searchParams.get("match") ?? "all";
  const event = url.searchParams.get("event") ?? "all";
  const sort = url.searchParams.get("sort") ?? "matches";

  const [
    attendeesRes,
    eventsRes,
    dreamsRes,
    givesRes,
    activityRes,
    matchesRes,
  ] = await Promise.all([
    admin
      .from("event_attendees")
      .select(
        "id, name, email, event_id, tenant_id, created_at, attendee_profiles(full_name, occupation, phone, photo_url, personal_link, one_liner)",
      )
      .order("name", { ascending: true }),
    admin.from("events").select("id, name"),
    admin.from("dreams").select("id, attendee_id, description, category, tags"),
    admin.from("gives").select("id, attendee_id, description, category, tags"),
    admin
      .from("activity_log")
      .select("attendee_id, created_at")
      .not("attendee_id", "is", null)
      .order("created_at", { ascending: false }),
    admin
      .from("matches")
      .select("event_id, attendee_a_id, attendee_b_id, status")
      .neq("status", "deleted"),
  ]);

  if (attendeesRes.error) {
    return NextResponse.json(
      { data: null, success: false, message: attendeesRes.error.message },
      { status: 500 },
    );
  }

  const eventMap = new Map(
    ((eventsRes.data ?? []) as Array<{ id: string; name: string }>).map((e) => [
      e.id,
      e.name,
    ]),
  );
  const eventOptions = Array.from(eventMap, ([id, name]) => ({
    id,
    name,
  })).sort((a, b) => a.name.localeCompare(b.name));

  type SubmissionItem = AdminAttendee["dreams"][number];

  const dreamsByAttendee = new Map<string, SubmissionItem[]>();
  for (const d of (dreamsRes.data ?? []) as Array<{
    id: string;
    attendee_id: string | null;
    description: string;
    category: string | null;
    tags: string[] | null;
  }>) {
    if (!d.attendee_id) continue;
    const list = dreamsByAttendee.get(d.attendee_id) ?? [];
    list.push({
      id: d.id,
      description: d.description,
      category: d.category,
      tags: d.tags,
    });
    dreamsByAttendee.set(d.attendee_id, list);
  }

  const givesByAttendee = new Map<string, SubmissionItem[]>();
  for (const g of (givesRes.data ?? []) as Array<{
    id: string;
    attendee_id: string | null;
    description: string;
    category: string | null;
    tags: string[] | null;
  }>) {
    if (!g.attendee_id) continue;
    const list = givesByAttendee.get(g.attendee_id) ?? [];
    list.push({
      id: g.id,
      description: g.description,
      category: g.category,
      tags: g.tags,
    });
    givesByAttendee.set(g.attendee_id, list);
  }

  // Most-recent activity per attendee. Rows come back DESC, so the first hit
  // per attendee_id wins.
  const lastActivityMap = new Map<string, string>();
  for (const row of (activityRes.data ?? []) as Array<{
    attendee_id: string | null;
    created_at: string;
  }>) {
    if (!row.attendee_id) continue;
    if (!lastActivityMap.has(row.attendee_id)) {
      lastActivityMap.set(row.attendee_id, row.created_at);
    }
  }

  const activeMatchCountByAttendee = new Map<string, number>();
  const declinedMatchByAttendee = new Set<string>();
  for (const row of (matchesRes.data ?? []) as Array<{
    event_id: string;
    attendee_a_id: string | null;
    attendee_b_id: string | null;
    status: string;
  }>) {
    for (const attendeeId of [row.attendee_a_id, row.attendee_b_id]) {
      if (!attendeeId) continue;
      const key = `${attendeeId}:${row.event_id}`;
      if (["declined", "deleted"].includes(row.status)) {
        if (row.status === "declined") declinedMatchByAttendee.add(key);
        continue;
      }
      activeMatchCountByAttendee.set(
        key,
        (activeMatchCountByAttendee.get(key) ?? 0) + 1,
      );
    }
  }

  const eventCountByEmail = new Map<string, Set<string>>();
  for (const attendee of (attendeesRes.data ?? []) as Array<{
    name: string;
    email: string;
    event_id: string;
  }>) {
    const key = (attendee.email || attendee.name).trim().toLowerCase();
    const ids = eventCountByEmail.get(key) ?? new Set<string>();
    if (attendee.event_id) ids.add(attendee.event_id);
    eventCountByEmail.set(key, ids);
  }

  type ProfileShape = {
    full_name: string;
    occupation: string | null;
    phone: string | null;
    photo_url: string | null;
    personal_link: string | null;
    one_liner: string | null;
  };

  let result: AdminAttendee[] = (attendeesRes.data ?? []).map(
    (a: {
      id: string;
      name: string;
      email: string;
      event_id: string;
      tenant_id: string | null;
      created_at: string;
      attendee_profiles?: ProfileShape[] | ProfileShape | null;
    }) => {
      const ap = Array.isArray(a.attendee_profiles)
        ? a.attendee_profiles[0]
        : a.attendee_profiles;
      const matchKey = `${a.id}:${a.event_id}`;
      const emailKey = (a.email || a.name).trim().toLowerCase();
      return {
        id: a.id,
        name: ap?.full_name ?? a.name,
        email: a.email,
        phone: ap?.phone ?? null,
        occupation: ap?.occupation ?? null,
        photoUrl: ap?.photo_url ?? null,
        personalLink: ap?.personal_link ?? null,
        oneLiner: ap?.one_liner ?? null,
        eventId: a.event_id,
        eventName: eventMap.get(a.event_id) ?? "",
        tenantId: a.tenant_id,
        dreams: dreamsByAttendee.get(a.id) ?? [],
        gives: givesByAttendee.get(a.id) ?? [],
        createdAt: a.created_at,
        lastActivity: lastActivityMap.get(a.id) ?? null,
        activeMatchCount: activeMatchCountByAttendee.get(matchKey) ?? 0,
        hasDeclinedMatches: declinedMatchByAttendee.has(matchKey),
        eventRecordCount: Math.max(
          eventCountByEmail.get(emailKey)?.size ?? 0,
          1,
        ),
      };
    },
  );

  if (!paginated) {
    return NextResponse.json({ data: result, success: true });
  }

  if (event !== "all") {
    result = result.filter((attendee) => attendee.eventId === event);
  }

  if (match !== "all") {
    result = result.filter((attendee) =>
      match === "matched"
        ? attendee.activeMatchCount > 0
        : attendee.activeMatchCount === 0,
    );
  }

  if (search) {
    result = result.filter((attendee) => {
      const occupation = attendee.occupation?.replace(/_/g, " ") ?? "";
      return (
        attendee.name.toLowerCase().includes(search) ||
        attendee.email.toLowerCase().includes(search) ||
        occupation.toLowerCase().includes(search) ||
        attendee.eventName.toLowerCase().includes(search) ||
        attendee.dreams.some((item) =>
          item.description.toLowerCase().includes(search),
        ) ||
        attendee.gives.some((item) =>
          item.description.toLowerCase().includes(search),
        )
      );
    });
  }

  result.sort((a, b) => {
    if (sort === "name") return a.name.localeCompare(b.name);
    if (sort === "email") return a.email.localeCompare(b.email);
    if (sort === "createdAt") {
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    }
    if (sort === "lastActivity") {
      return (
        new Date(b.lastActivity ?? b.createdAt).getTime() -
        new Date(a.lastActivity ?? a.createdAt).getTime()
      );
    }
    return b.activeMatchCount - a.activeMatchCount;
  });

  const total = result.length;
  const start = (page - 1) * limit;
  const paged = result.slice(start, start + limit);

  return NextResponse.json({
    data: { attendees: paged, total, page, limit, eventOptions },
    success: true,
  });
}
