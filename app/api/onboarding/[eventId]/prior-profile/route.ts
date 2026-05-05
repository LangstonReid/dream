import { type NextRequest, NextResponse } from "next/server";

import { createAdminClient } from "@/lib/supabase/admin";
import type {
  DbAttendee,
  DbAttendeeProfile,
  DbDream,
  DbGive,
} from "@/types/database";

interface RouteParams {
  params: Promise<{ eventId: string }>;
}

export interface PriorDream {
  description: string;
  category: string;
  tags: string[];
  createdAt: string;
}

export interface PriorGive {
  description: string;
  category: string;
  tags: string[];
  createdAt: string;
}

export interface PriorProfilePayload {
  fullName: string;
  occupation: string;
  personalLink: string;
  photoUrl: string | null;
  oneLiner: string | null;
  phone: string | null;
}

export type PriorProfileResponse =
  | { hasPrior: false }
  | {
      hasPrior: true;
      profile: PriorProfilePayload;
      dreams: PriorDream[];
      gives: PriorGive[];
      priorEventName: string | null;
      priorCompletedAt: string;
    };

/**
 * Returning-attendee lookup. Given a valid invite token, check whether the
 * email on that invite has a completed onboarding in any *other* event within
 * the same tenant. If so, return the most recent profile + dreams + gives
 * snapshot so the client can pre-populate a review screen.
 *
 * Only `onboarding_completed = true` prior attendees count — an in-progress
 * invite on another event never short-circuits the flow.
 */
export async function GET(
  req: NextRequest,
  { params }: RouteParams,
): Promise<NextResponse> {
  const { eventId } = await params;
  const token = req.nextUrl.searchParams.get("token");

  if (!token) {
    return NextResponse.json(
      { success: false, message: "Missing token." },
      { status: 400 },
    );
  }

  const supabase = createAdminClient();

  const { data: attendee } = await supabase
    .from("event_attendees")
    .select("*")
    .eq("event_id", eventId)
    .eq("token", token)
    .single<DbAttendee>();

  if (!attendee) {
    return NextResponse.json(
      { success: false, message: "Invalid or expired token." },
      { status: 401 },
    );
  }

  if (attendee.onboarding_completed) {
    return NextResponse.json({
      success: true,
      data: { hasPrior: false } as PriorProfileResponse,
    });
  }

  const { data: priorAttendees } = await supabase
    .from("event_attendees")
    .select("id, event_id, onboarding_completed_at")
    .eq("email", attendee.email)
    .eq("tenant_id", attendee.tenant_id)
    .eq("onboarding_completed", true)
    .neq("id", attendee.id)
    .order("onboarding_completed_at", { ascending: false })
    .limit(1)
    .returns<
      { id: string; event_id: string; onboarding_completed_at: string }[]
    >();

  const prior = priorAttendees?.[0];
  if (!prior) {
    return NextResponse.json({
      success: true,
      data: { hasPrior: false } as PriorProfileResponse,
    });
  }

  const [profileRes, dreamsRes, givesRes, eventRes] = await Promise.all([
    supabase
      .from("attendee_profiles")
      .select(
        "full_name, occupation, personal_link, photo_url, one_liner, phone",
      )
      .eq("attendee_id", prior.id)
      .single<
        Pick<
          DbAttendeeProfile,
          | "full_name"
          | "occupation"
          | "personal_link"
          | "photo_url"
          | "one_liner"
          | "phone"
        >
      >(),
    supabase
      .from("dreams")
      .select("description, category, tags, created_at")
      .eq("attendee_id", prior.id)
      .order("created_at", { ascending: true })
      .returns<
        Pick<DbDream, "description" | "category" | "tags" | "created_at">[]
      >(),
    supabase
      .from("gives")
      .select("description, category, tags, created_at")
      .eq("attendee_id", prior.id)
      .order("created_at", { ascending: true })
      .returns<
        Pick<DbGive, "description" | "category" | "tags" | "created_at">[]
      >(),
    supabase
      .from("events")
      .select("name")
      .eq("id", prior.event_id)
      .single<{ name: string }>(),
  ]);

  if (!profileRes.data) {
    return NextResponse.json({
      success: true,
      data: { hasPrior: false } as PriorProfileResponse,
    });
  }

  const payload: PriorProfileResponse = {
    hasPrior: true,
    profile: {
      fullName: profileRes.data.full_name,
      occupation: profileRes.data.occupation,
      personalLink: profileRes.data.personal_link ?? "",
      photoUrl: profileRes.data.photo_url,
      oneLiner: profileRes.data.one_liner ?? null,
      phone: profileRes.data.phone ?? null,
    },
    dreams: (dreamsRes.data ?? []).map((d) => ({
      description: d.description,
      category: d.category ?? "",
      tags: d.tags ?? [],
      createdAt: d.created_at,
    })),
    gives: (givesRes.data ?? []).map((g) => ({
      description: g.description,
      category: g.category ?? "",
      tags: g.tags ?? [],
      createdAt: g.created_at,
    })),
    priorEventName: eventRes.data?.name ?? null,
    priorCompletedAt: prior.onboarding_completed_at,
  };

  return NextResponse.json({ success: true, data: payload });
}
