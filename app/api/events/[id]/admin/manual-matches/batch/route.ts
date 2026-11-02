import { cookies } from "next/headers";
import { type NextRequest, NextResponse } from "next/server";
import { isEventOrganizer } from "@/lib/auth/event-access";
import {
  eventsService,
  type ManualMatchBatchResult,
  manualMatchesService,
} from "@/lib/services";
import { MATCH_STATE_MESSAGES } from "@/lib/services/match-state-machine";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { ApiResponse } from "@/types";

interface RouteParams {
  params: Promise<{ id: string }>;
}

interface BatchBody {
  pairs?: Array<{
    dreamId?: unknown;
    giveId?: unknown;
  }>;
}

function parsePairs(
  body: BatchBody,
):
  | { ok: true; pairs: Array<{ dreamId: string; giveId: string }> }
  | { ok: false; message: string } {
  if (!Array.isArray(body.pairs)) {
    return {
      ok: false,
      message: "At least one Dream and Give pair is required.",
    };
  }

  const pairs: Array<{ dreamId: string; giveId: string }> = [];
  for (const pair of body.pairs) {
    if (typeof pair.dreamId !== "string" || typeof pair.giveId !== "string") {
      return {
        ok: false,
        message: "Each pair must include dreamId and giveId.",
      };
    }
    const dreamId = pair.dreamId.trim();
    const giveId = pair.giveId.trim();
    if (!dreamId || !giveId) {
      return {
        ok: false,
        message: "Each pair must include dreamId and giveId.",
      };
    }
    pairs.push({ dreamId, giveId });
  }

  if (pairs.length === 0) {
    return {
      ok: false,
      message: "At least one Dream and Give pair is required.",
    };
  }

  return { ok: true, pairs };
}

export async function POST(
  request: NextRequest,
  { params }: RouteParams,
): Promise<NextResponse<ApiResponse<ManualMatchBatchResult>>> {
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
  const [eventResult, profileResult] = await Promise.all([
    eventsService.getEvent(supabase, eventId),
    supabase
      .from("users_profiles")
      .select("user_role, name, email")
      .eq("id", user.id)
      .single<{ user_role: string; name: string | null; email: string }>(),
  ]);

  const event = eventResult.data;
  const isSuperAdmin = profileResult.data?.user_role === "super_admin";
  if (!event) {
    return NextResponse.json(
      { data: null, success: false, message: "Event not found" },
      { status: 404 },
    );
  }
  if (!isSuperAdmin && !(await isEventOrganizer(user.id, event))) {
    return NextResponse.json(
      { data: null, success: false, message: "Forbidden" },
      { status: 403 },
    );
  }
  if (event.status === "archived") {
    return NextResponse.json(
      {
        data: null,
        success: false,
        message: MATCH_STATE_MESSAGES.archiveBlocked,
      },
      { status: 422 },
    );
  }

  const body = (await request.json().catch(() => ({}))) as BatchBody;
  const parsed = parsePairs(body);
  if (!parsed.ok) {
    return NextResponse.json(
      {
        data: null,
        success: false,
        message: parsed.message,
      },
      { status: 400 },
    );
  }

  const admin = createAdminClient();
  const organizerName =
    profileResult.data?.name ?? profileResult.data?.email ?? "The Organizer";

  const result = await manualMatchesService.createBatch({
    userSupabase: supabase,
    adminSupabase: admin,
    event,
    userId: user.id,
    organizerName,
    pairs: parsed.pairs,
  });

  if (!result.ok) {
    return NextResponse.json(
      { data: null, success: false, message: result.message },
      { status: result.status },
    );
  }

  return NextResponse.json(
    {
      data: result.data,
      success: true,
      message:
        result.data.emailFailures.length > 0
          ? "Matches created. Some notifications failed and can be resent."
          : "Matches created and notifications sent.",
    },
    { status: 201 },
  );
}
