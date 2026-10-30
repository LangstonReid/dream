import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { requireOrganizer } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";

interface RouteParams {
  params: Promise<{ id: string }>;
}

const paramsSchema = z.object({ id: z.string().uuid() });

export interface NeedsManualMatch {
  attendeeId: string;
  name: string;
  /** Matches this person has after balancing, out of the 3 they should have. */
  matchCount: number;
}

/**
 * People still under 3 matches after the event's latest balanced run, so the
 * organizer knows who to match by hand (FR-MAT-4).
 */
export async function GET(
  _request: NextRequest,
  { params }: RouteParams,
): Promise<NextResponse> {
  const parsed = paramsSchema.safeParse(await params);
  if (!parsed.success) {
    return NextResponse.json(
      { data: null, success: false, message: "Invalid event id." },
      { status: 400 },
    );
  }
  const eventId = parsed.data.id;
  const auth = await requireOrganizer(eventId);
  if (!auth.ok) return auth.response;

  const admin = createAdminClient();
  // The latest completed run, not the latest run that listed anyone: a run that
  // leaves everyone at 3 or more writes no rows, and its empty list must win
  // over an older run's.
  const latest = await admin
    .from("matching_runs")
    .select("id")
    .eq("event_id", eventId)
    .eq("status", "completed")
    .not("completed_at", "is", null)
    .order("completed_at", { ascending: false })
    .limit(1)
    .maybeSingle<{ id: string }>();
  if (latest.error) {
    return NextResponse.json(
      { data: null, success: false, message: latest.error.message },
      { status: 500 },
    );
  }
  if (!latest.data) return NextResponse.json({ data: [], success: true });

  const rows = await admin
    .from("matching_run_needs_manual_match")
    .select("attendee_id, match_count")
    .eq("run_id", latest.data.id)
    .returns<Array<{ attendee_id: string; match_count: number }>>();
  if (rows.error) {
    return NextResponse.json(
      { data: null, success: false, message: rows.error.message },
      { status: 500 },
    );
  }

  const ids = (rows.data ?? []).map((row) => row.attendee_id);
  const [attendees, profiles] = ids.length
    ? await Promise.all([
        admin.from("event_attendees").select("id, name").in("id", ids),
        admin
          .from("attendee_profiles")
          .select("attendee_id, full_name")
          .in("attendee_id", ids),
      ])
    : [{ data: [] }, { data: [] }];
  const names = new Map<string, string>(
    (attendees.data ?? []).map((a) => [a.id, a.name]),
  );
  for (const profile of profiles.data ?? []) {
    if (profile.full_name) names.set(profile.attendee_id, profile.full_name);
  }

  const people: NeedsManualMatch[] = (rows.data ?? [])
    .map((row) => ({
      attendeeId: row.attendee_id,
      name: names.get(row.attendee_id) ?? "Attendee",
      matchCount: row.match_count,
    }))
    .sort(
      (a, b) => a.matchCount - b.matchCount || a.name.localeCompare(b.name),
    );
  return NextResponse.json({ data: people, success: true });
}
