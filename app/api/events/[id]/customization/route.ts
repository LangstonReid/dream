/**
 * An event's published customization (SRS 3.4).
 *
 * GET returns what attendees currently see. PUT is the editor's Save: it
 * publishes a new version. Unsaved edits never reach this route, so attendees
 * only ever see published values.
 */

import { cookies } from "next/headers";
import { type NextRequest, NextResponse } from "next/server";

import { requireOrganizer } from "@/lib/auth";
import {
  publishCustomizationSchema,
  readablePrimary,
} from "@/lib/organizer/customization-schema";
import { activityLogService } from "@/lib/services";
import {
  getPublishedCustomization,
  publishCustomization,
  removeReplacedLogo,
} from "@/lib/services/event-customization.service";
import { createClient } from "@/lib/supabase/server";
import { ACTIVITY_ACTIONS } from "@/types/entities";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function GET(
  _request: NextRequest,
  { params }: RouteParams,
): Promise<NextResponse> {
  const { id } = await params;
  const auth = await requireOrganizer(id);
  if (!auth.ok) return auth.response;

  return NextResponse.json({
    data: await getPublishedCustomization(id),
    success: true,
  });
}

export async function PUT(
  request: NextRequest,
  { params }: RouteParams,
): Promise<NextResponse> {
  const { id } = await params;
  const auth = await requireOrganizer(id);
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => null);
  const parsed = publishCustomizationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        data: null,
        success: false,
        message: parsed.error.issues[0]?.message ?? "Invalid customization.",
      },
      { status: 400 },
    );
  }

  const { primary, adjusted } = readablePrimary(parsed.data.look.primary);
  const input = {
    ...parsed.data,
    look: { ...parsed.data.look, primary },
  };

  const previous = await getPublishedCustomization(id);
  const { version, error } = await publishCustomization(id, auth.userId, input);
  if (error || version === null) {
    return NextResponse.json(
      { data: null, success: false, message: "Could not save your changes." },
      { status: 500 },
    );
  }

  await removeReplacedLogo(id, previous?.look.logoUrl, input.look.logoUrl);

  await activityLogService.logActivity(createClient(cookies()), {
    eventId: id,
    userId: auth.userId,
    action: ACTIVITY_ACTIONS.EVENT_UPDATED,
    metadata: { changedFields: ["customization"], version },
  });

  return NextResponse.json({
    data: { version, primary, primaryAdjusted: adjusted },
    success: true,
  });
}
