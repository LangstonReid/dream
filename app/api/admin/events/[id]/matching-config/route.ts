import { cookies } from "next/headers";
import { type NextRequest, NextResponse } from "next/server";

import { createClient } from "@/lib/supabase/server";
import type { ApiResponse } from "@/types";

interface RouteParams {
  params: Promise<{ id: string }>;
}

interface MatchingConfig {
  surfacingThreshold: number;
}

export async function PATCH(
  request: NextRequest,
  { params }: RouteParams,
): Promise<NextResponse<ApiResponse<MatchingConfig>>> {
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
  const body = (await request.json()) as Partial<MatchingConfig>;
  if (
    !Number.isInteger(body.surfacingThreshold) ||
    (body.surfacingThreshold ?? 0) < 50 ||
    (body.surfacingThreshold ?? 0) > 100
  ) {
    return NextResponse.json(
      {
        data: null,
        success: false,
        message: "surfacingThreshold must be an integer from 50 to 100.",
      },
      { status: 400 },
    );
  }
  const { id: eventId } = await params;
  const { error } = await supabase
    .from("events")
    .update({ ai_match_surfacing_threshold: body.surfacingThreshold })
    .eq("id", eventId);
  if (error) {
    return NextResponse.json(
      { data: null, success: false, message: error.message },
      { status: 500 },
    );
  }
  return NextResponse.json({
    data: { surfacingThreshold: body.surfacingThreshold as number },
    success: true,
  });
}
