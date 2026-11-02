import { cookies } from "next/headers";
import { type NextRequest, NextResponse } from "next/server";
import { isEventOrganizer } from "@/lib/auth/event-access";
import { createClient } from "@/lib/supabase/server";
import type { ApiResponse } from "@/types";
import type { DbQualityCalibration } from "@/types/database";
import type { Json } from "@/types/database.gen";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function PUT(
  request: NextRequest,
  { params }: RouteParams,
): Promise<NextResponse<ApiResponse<DbQualityCalibration | null>>> {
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

  // Verify the user is an organizer of this event's organization
  const { data: event } = await supabase
    .from("events")
    .select("organizer_id, organization_id")
    .eq("id", eventId)
    .single();

  if (
    !event ||
    !(await isEventOrganizer(user.id, {
      organizerId: event.organizer_id,
      organizationId: event.organization_id,
    }))
  ) {
    return NextResponse.json(
      { data: null, success: false, message: "Not found or not authorized" },
      { status: 404 },
    );
  }

  const body = (await request.json()) as { calibration: DbQualityCalibration };

  if (!body.calibration || typeof body.calibration !== "object") {
    return NextResponse.json(
      { data: null, success: false, message: "Invalid calibration data." },
      { status: 400 },
    );
  }

  const {
    dreamLow,
    dreamHigh,
    dreamDescriptor,
    giveLow,
    giveHigh,
    giveDescriptor,
  } = body.calibration;

  // Validate max length
  const fields = [
    dreamLow,
    dreamHigh,
    dreamDescriptor,
    giveLow,
    giveHigh,
    giveDescriptor,
  ];
  for (const f of fields) {
    if (f && f.length > 500) {
      return NextResponse.json(
        {
          data: null,
          success: false,
          message: "Each field must be under 500 characters.",
        },
        { status: 400 },
      );
    }
  }

  // Sanitize: trim whitespace, build clean object
  const sanitized: DbQualityCalibration = {};
  if (dreamLow?.trim()) sanitized.dreamLow = dreamLow.trim();
  if (dreamHigh?.trim()) sanitized.dreamHigh = dreamHigh.trim();
  if (dreamDescriptor?.trim())
    sanitized.dreamDescriptor = dreamDescriptor.trim();
  if (giveLow?.trim()) sanitized.giveLow = giveLow.trim();
  if (giveHigh?.trim()) sanitized.giveHigh = giveHigh.trim();
  if (giveDescriptor?.trim()) sanitized.giveDescriptor = giveDescriptor.trim();

  // If all fields are empty, store null
  const hasAnyValue = Object.keys(sanitized).length > 0;

  const { error } = await supabase
    .from("events")
    .update({
      quality_calibration: (hasAnyValue ? sanitized : null) as unknown as Json,
    })
    .eq("id", eventId);

  if (error) {
    return NextResponse.json(
      { data: null, success: false, message: error.message },
      { status: 500 },
    );
  }

  return NextResponse.json({
    data: hasAnyValue ? sanitized : null,
    success: true,
  });
}
