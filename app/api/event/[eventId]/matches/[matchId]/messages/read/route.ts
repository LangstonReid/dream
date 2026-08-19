import { type NextRequest, NextResponse } from "next/server";

import {
  ensureMatchConversation,
  validateUnlockedMatchMessageAccess,
} from "@/lib/attendee-match-messages";
import { createAdminClient } from "@/lib/supabase/admin";
import type { ApiResponse } from "@/types";

interface RouteParams {
  params: Promise<{ eventId: string; matchId: string }>;
}

interface MarkReadBody {
  token?: string;
}

export async function POST(
  request: NextRequest,
  { params }: RouteParams,
): Promise<NextResponse<ApiResponse<{ lastReadAt: string }>>> {
  const { eventId, matchId } = await params;
  let body: MarkReadBody;
  try {
    body = (await request.json()) as MarkReadBody;
  } catch {
    return NextResponse.json(
      { data: null, success: false, message: "Invalid JSON body." },
      { status: 400 },
    );
  }

  const admin = createAdminClient();
  const access = await validateUnlockedMatchMessageAccess({
    admin,
    eventId,
    matchId,
    token: body.token,
  });

  if (!access.ok) {
    return NextResponse.json(
      { data: null, success: false, message: access.message },
      { status: access.status },
    );
  }

  const conversation = await ensureMatchConversation(admin, eventId, matchId);
  if (!conversation) {
    return NextResponse.json(
      {
        data: null,
        success: false,
        message: "Unable to open this conversation.",
      },
      { status: 500 },
    );
  }

  const lastReadAt = new Date().toISOString();
  const { error } = await admin.from("match_message_reads").upsert(
    {
      conversation_id: conversation.id,
      attendee_id: access.attendee.id,
      last_read_at: lastReadAt,
    },
    { onConflict: "conversation_id,attendee_id" },
  );

  if (error) {
    return NextResponse.json(
      {
        data: null,
        success: false,
        message: "Failed to mark conversation read.",
      },
      { status: 500 },
    );
  }

  return NextResponse.json({
    data: { lastReadAt },
    success: true,
  });
}
