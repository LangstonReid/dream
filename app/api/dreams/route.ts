import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";

import { createClient } from "@/lib/supabase/server";
import { dreamsService } from "@/lib/services";
import type { ApiResponse } from "@/types";
import type { Dream, CreateDreamInput } from "@/types/entities";

export async function GET(
  request: NextRequest,
): Promise<NextResponse<ApiResponse<Dream[]>>> {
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
  const eventId = searchParams.get("eventId");
  const userId = searchParams.get("userId");

  if (userId) {
    const { data, error } = await dreamsService.getDreamsByUser(
      supabase,
      userId,
      eventId ?? undefined,
    );
    if (error || !data)
      return NextResponse.json(
        { data: [], success: false, message: error ?? "Error" },
        { status: 500 },
      );
    return NextResponse.json({ data, success: true });
  }

  if (!eventId) {
    return NextResponse.json(
      { data: [], success: false, message: "eventId or userId is required" },
      { status: 400 },
    );
  }

  const { data, error } = await dreamsService.getDreamsByEvent(
    supabase,
    eventId,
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
): Promise<NextResponse<ApiResponse<Dream>>> {
  const supabase = createClient(cookies());
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json(
      { data: null as unknown as Dream, success: false, message: "Unauthorized" },
      { status: 401 },
    );
  }

  const body = (await request.json()) as CreateDreamInput;

  if (!body.userId || !body.eventId || !body.tenantId || !body.description) {
    return NextResponse.json(
      {
        data: null as unknown as Dream,
        success: false,
        message: "userId, eventId, tenantId and description are required",
      },
      { status: 400 },
    );
  }

  const { data, error } = await dreamsService.createDream(supabase, body);
  if (error || !data)
    return NextResponse.json(
      {
        data: null as unknown as Dream,
        success: false,
        message: error ?? "Error",
      },
      { status: 500 },
    );
  return NextResponse.json({ data, success: true }, { status: 201 });
}
