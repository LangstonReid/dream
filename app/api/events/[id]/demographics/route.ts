import { cookies } from "next/headers";
import { type NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import type { ApiResponse } from "@/types";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export type DemographicsField = "race" | "age" | "location";

export interface DemographicsBucket {
  value: string;
  count: number;
}

export interface EventDemographics {
  /** Attendees who answered at least one optional question. */
  responded: number;
  race: DemographicsBucket[];
  age: DemographicsBucket[];
  location: DemographicsBucket[];
}

/**
 * Room totals for the optional questions attendees answer during onboarding.
 *
 * Organizers never see an individual's answers. The only read path is the
 * `event_demographics_summary` RPC, which runs as the database owner, checks
 * that the caller is the event's organizer or a super admin, and collapses any
 * bucket smaller than five people into "Other". The call goes through the
 * caller's own session so `auth.uid()` inside the function is the organizer.
 */
export async function GET(
  _request: NextRequest,
  { params }: RouteParams,
): Promise<NextResponse<ApiResponse<EventDemographics>>> {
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

  const { id: eventId } = await params;
  const { data, error } = await supabase.rpc("event_demographics_summary", {
    p_event_id: eventId,
  });

  if (error) {
    const forbidden = error.message.includes("not allowed");
    return NextResponse.json(
      {
        data: null,
        success: false,
        message: forbidden ? "Forbidden" : "Could not load room totals",
      },
      { status: forbidden ? 403 : 500 },
    );
  }

  const result: EventDemographics = {
    responded: 0,
    race: [],
    age: [],
    location: [],
  };
  const fields: DemographicsField[] = ["race", "age", "location"];
  for (const row of data ?? []) {
    if (!fields.includes(row.field as DemographicsField)) continue;
    result[row.field as DemographicsField].push({
      value: row.value,
      count: Number(row.count),
    });
  }
  for (const field of fields) {
    result[field].sort((a, b) => {
      if (a.value === "Not answered") return 1;
      if (b.value === "Not answered") return -1;
      if (a.value === "Other") return 1;
      if (b.value === "Other") return -1;
      return b.count - a.count;
    });
  }
  // Every attendee with a row answered at least one question, and each field
  // has exactly one row per attendee, so any field's total is the respondent count.
  result.responded = result.race.reduce((sum, b) => sum + b.count, 0);

  return NextResponse.json({ data: result, success: true });
}
