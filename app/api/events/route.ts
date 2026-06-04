import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";

import { createClient } from "@/lib/supabase/server";
import { activityLogService, eventsService } from "@/lib/services";
import type { ApiResponse } from "@/types";
import {
  ACTIVITY_ACTIONS,
  type Event,
  type CreateEventInput,
} from "@/types/entities";

export async function GET(
  request: NextRequest,
): Promise<NextResponse<ApiResponse<Event[]>>> {
  const supabase = createClient(cookies());
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json(
      { data: [], success: false, message: "Unauthorized" },
      { status: 401 },
    );
  }

  const { searchParams } = new URL(request.url);
  const tenantId = searchParams.get("tenantId");
  const organizerId = searchParams.get("organizerId");

  if (organizerId) {
    const { data, error } = await eventsService.getEventsByOrganizer(
      supabase,
      organizerId,
    );
    if (error || !data)
      return NextResponse.json(
        { data: [], success: false, message: error ?? "Error" },
        { status: 500 },
      );
    return NextResponse.json({ data, success: true });
  }

  if (!tenantId) {
    return NextResponse.json(
      {
        data: [],
        success: false,
        message: "tenantId or organizerId is required",
      },
      { status: 400 },
    );
  }

  const { data, error } = await eventsService.getEventsByTenant(
    supabase,
    tenantId,
  );
  if (error || !data)
    return NextResponse.json(
      { data: [], success: false, message: error ?? "Error" },
      { status: 500 },
    );
  return NextResponse.json({ data, success: true });
}

export async function POST(
  request: NextRequest,
): Promise<NextResponse<ApiResponse<Event>>> {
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

  const body = (await request.json()) as CreateEventInput;

  // Always use the authenticated user's ID as organizerId — never trust the client
  body.organizerId = user.id;

  // If tenantId is missing, derive it from the user's profile (mirrors get_my_tenant_id())
  if (!body.tenantId) {
    const { data: profile } = await supabase
      .from("users_profiles")
      .select("tenant_id")
      .eq("id", user.id)
      .single<{ tenant_id: string | null }>();
    body.tenantId = profile?.tenant_id ?? user.id;
  }

  if (!body.name) {
    return NextResponse.json(
      {
        data: null,
        success: false,
        message: "Event name is required",
      },
      { status: 400 },
    );
  }

  const { data, error } = await eventsService.createEvent(supabase, body);
  if (error || !data)
    return NextResponse.json(
      {
        data: null,
        success: false,
        message: error ?? "Error",
      },
      { status: 500 },
    );

  await activityLogService.logActivity(supabase, {
    eventId: data.id,
    userId: user.id,
    action: ACTIVITY_ACTIONS.EVENT_CREATED,
    metadata: { eventName: data.name, status: data.status },
  });

  return NextResponse.json({ data, success: true }, { status: 201 });
}
