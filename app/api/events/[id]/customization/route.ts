/**
 * An event's published customization (SRS 3.4).
 *
 * GET returns what attendees currently see. PUT is the editor's Save: it
 * publishes a new version. Unsaved edits never reach this route, so attendees
 * only ever see published values.
 */

import { cookies } from "next/headers";
import { after, type NextRequest, NextResponse } from "next/server";

import { balanceEventMatches } from "@/lib/ai-matching/balancing";
import { writeMissingExplanations } from "@/lib/ai-matching/explaining";
import { requireOrganizer } from "@/lib/auth";
import { getOpenAI } from "@/lib/clients/openai";
import { eventSetup as copy } from "@/lib/copy/event-setup";
import {
  describeRefusal,
  publishCustomizationSchema,
  readablePrimary,
} from "@/lib/organizer/customization-schema";
import { suggestedGivesForEvent } from "@/lib/organizer/suggested-gives";
import { activityLogService } from "@/lib/services";
import {
  getPublishedCustomization,
  publishCustomization,
  removeReplacedLogo,
} from "@/lib/services/event-customization.service";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { Json } from "@/types/database.gen";
import { ACTIVITY_ACTIONS } from "@/types/entities";

export const maxDuration = 60;

interface RouteParams {
  params: Promise<{ id: string }>;
}

const refuse = (message: string, status: number) =>
  NextResponse.json({ data: null, success: false, message }, { status });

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
        message: parsed.error.issues[0]
          ? describeRefusal(parsed.error.issues[0])
          : "Invalid customization.",
      },
      { status: 400 },
    );
  }

  // The same capacity rules the event update route applies: never below the
  // people already in, and never lowered once set.
  const capacity = parsed.data.details.capacity;
  if (capacity !== null) {
    const { count } = await createAdminClient()
      .from("event_attendees")
      .select("id", { count: "exact", head: true })
      .eq("event_id", id);
    const joined = count ?? 0;
    if (capacity < joined)
      return refuse(
        copy.details.capacity_below_attendees.replace("{n}", String(joined)),
        422,
      );
    const current = auth.event.attendeeCap;
    if (current !== null && capacity < current)
      return refuse(
        copy.details.capacity_decrease.replace("{n}", String(current)),
        422,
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

  // Keep the list the event itself holds in step with what was published, so
  // anything that still reads it sees the same Suggested Gives. A failure here
  // must not undo a save that already went through.
  const { error: mirrorError } = await createAdminClient()
    .from("events")
    .update({
      suggested_gives: suggestedGivesForEvent(
        input.questions.suggestedGives,
      ) as unknown as Json,
    })
    .eq("id", id);
  if (mirrorError)
    console.error("Suggested gives were not mirrored:", mirrorError.message);

  // A new strictness or limit per person changes which pairs are shown, so
  // balance them again. Failing here must not undo a save that already went
  // through.
  if (
    previous?.matching?.strictness !== input.matching.strictness ||
    previous?.matching?.maxPerAttendee !== input.matching.maxPerAttendee
  ) {
    const run = await rebalanceAfterStrictnessChange(id);
    // Pairs that just became visible have no note yet. Write them after the
    // response, so the save is not held up and a model error cannot undo it.
    if (run) {
      after(async () => {
        try {
          await writeMissingExplanations(createAdminClient(), getOpenAI(), run);
        } catch (error) {
          console.error(
            `Writing notes after a settings change failed for ${id}:`,
            error,
          );
        }
      });
    }
  }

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

/**
 * Re-balances an event's pairs after its strictness or limit per person changed
 * (FR-MAT-6, FR-MAT-4). Returns the run it balanced against, or null when the
 * event has no completed run or the pass failed.
 */
async function rebalanceAfterStrictnessChange(
  eventId: string,
): Promise<{ id: string; event_id: string } | null> {
  try {
    const admin = createAdminClient();
    const latest = await admin
      .from("matching_runs")
      .select("id")
      .eq("event_id", eventId)
      .eq("status", "completed")
      .order("completed_at", { ascending: false })
      .limit(1)
      .maybeSingle<{ id: string }>();
    if (!latest.data) return null;
    await balanceEventMatches(admin, { eventId, runId: latest.data.id });
    return { id: latest.data.id, event_id: eventId };
  } catch (error) {
    console.error(
      `Re-balancing after a settings change failed for ${eventId}:`,
      error,
    );
    return null;
  }
}
