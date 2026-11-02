import { cookies } from "next/headers";
import { type NextRequest, NextResponse } from "next/server";
import { isEventOrganizer } from "@/lib/auth/event-access";
import { DREAM_GIVE_CATEGORIES } from "@/lib/constants";
import { createClient } from "@/lib/supabase/server";
import type { ApiResponse } from "@/types";
import type { DbSuggestedGive } from "@/types/database";
import type { Json } from "@/types/database.gen";

interface RouteParams {
  params: Promise<{ id: string }>;
}

const VALID_CATEGORIES = DREAM_GIVE_CATEGORIES.map(
  (category) => category.value,
);

export async function PUT(
  request: NextRequest,
  { params }: RouteParams,
): Promise<NextResponse<ApiResponse<DbSuggestedGive[]>>> {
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

  const body = (await request.json()) as { gives: DbSuggestedGive[] };

  if (!Array.isArray(body.gives) || body.gives.length > 3) {
    return NextResponse.json(
      { data: null, success: false, message: "Provide up to 3 gives." },
      { status: 400 },
    );
  }

  // Validate each give
  for (const give of body.gives) {
    if (!give.description?.trim()) {
      return NextResponse.json(
        {
          data: null,
          success: false,
          message: "Each give must have a description.",
        },
        { status: 400 },
      );
    }
    if (!VALID_CATEGORIES.includes(give.category)) {
      return NextResponse.json(
        {
          data: null,
          success: false,
          message: `Invalid category: ${give.category}`,
        },
        { status: 400 },
      );
    }
  }

  const sanitized: DbSuggestedGive[] = body.gives.map((g) => ({
    description: g.description.trim(),
    category: g.category,
  }));

  const { error } = await supabase
    .from("events")
    .update({ suggested_gives: sanitized as unknown as Json })
    .eq("id", eventId);

  if (error) {
    return NextResponse.json(
      { data: null, success: false, message: error.message },
      { status: 500 },
    );
  }

  return NextResponse.json({ data: sanitized, success: true });
}
