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
  /** When the attendee first joined the Dream platform (event_attendees.created_at). */
  createdAt: string;
  /** Most recent activity_log timestamp for this attendee (falls back to createdAt). */
  lastActivity: string;
}

export async function GET(
  _request: NextRequest,
): Promise<NextResponse<ApiResponse<AdminAttendee[]>>> {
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

  const [attendeesRes, eventsRes, dreamsRes, givesRes, activityRes] =
    await Promise.all([
      admin
        .from("event_attendees")
        .select(
          "id, name, email, event_id, tenant_id, created_at, attendee_profiles(full_name, occupation, phone, photo_url, personal_link, one_liner)",
        )
        .order("name", { ascending: true }),
      admin.from("events").select("id, name"),
      admin
        .from("dreams")
        .select("id, attendee_id, description, category, tags"),
      admin
        .from("gives")
        .select("id, attendee_id, description, category, tags"),
      admin
        .from("activity_log")
        .select("attendee_id, created_at")
        .not("attendee_id", "is", null)
        .order("created_at", { ascending: false }),
    ]);

  const eventMap = new Map(
    ((eventsRes.data ?? []) as Array<{ id: string; name: string }>).map((e) => [
      e.id,
      e.name,
    ]),
  );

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

  type ProfileShape = {
    full_name: string;
    occupation: string | null;
    phone: string | null;
    photo_url: string | null;
    personal_link: string | null;
    one_liner: string | null;
  };

  const result: AdminAttendee[] = (attendeesRes.data ?? []).map(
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
        lastActivity: lastActivityMap.get(a.id) ?? a.created_at,
      };
    },
  );

  return NextResponse.json({ data: result, success: true });
}
