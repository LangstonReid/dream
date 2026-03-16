import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";

import { createClient } from "@/lib/supabase/server";
import { eventsService } from "@/lib/services/supabase";
import type { ApiResponse } from "@/types";
import type { Event, CreateEventInput } from "@/types/entities";

export async function GET(
  request: NextRequest,
): Promise<NextResponse<ApiResponse<Event[]>>> {
  const supabase = createClient(cookies());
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
  const body = (await request.json()) as CreateEventInput;

  console.log(body);

  if (!body.tenantId || !body.organizerId || !body.name) {
    return NextResponse.json(
      {
        data: null as unknown as Event,
        success: false,
        message: "tenantId, organizerId, and name are required",
      },
      { status: 400 },
    );
  }

  const { data, error } = await eventsService.createEvent(supabase, body);
  if (error || !data)
    return NextResponse.json(
      {
        data: null as unknown as Event,
        success: false,
        message: error ?? "Error",
      },
      { status: 500 },
    );
  return NextResponse.json({ data, success: true }, { status: 201 });
}
