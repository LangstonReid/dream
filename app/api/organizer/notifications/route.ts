import { cookies } from "next/headers";
import { type NextRequest, NextResponse } from "next/server";

import { requireOrganizerAccount } from "@/lib/auth";
import {
  type NotificationPrefs,
  notificationPrefsSchema,
  readNotificationPrefs,
} from "@/lib/organizer/notification-prefs";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

/** Which emails the signed-in organizer wants (Account, Notifications). */

export type { NotificationPrefs };

export async function GET(): Promise<NextResponse> {
  const auth = await requireOrganizerAccount();
  if (!auth.ok) return auth.response;

  const { data } = await createAdminClient()
    .from("users_profiles")
    .select("notification_prefs")
    .eq("id", auth.userId)
    .maybeSingle();
  return NextResponse.json({
    data: readNotificationPrefs(data?.notification_prefs),
    success: true,
  });
}

export async function PUT(request: NextRequest): Promise<NextResponse> {
  const auth = await requireOrganizerAccount();
  if (!auth.ok) return auth.response;

  const parsed = notificationPrefsSchema.safeParse(
    await request.json().catch(() => null),
  );
  if (!parsed.success) {
    return NextResponse.json(
      {
        data: null,
        success: false,
        message: "Choose on or off for each email.",
      },
      { status: 422 },
    );
  }

  // Through the organizer's own session, so row level security still applies.
  const supabase = createClient(cookies());
  const { error } = await supabase
    .from("users_profiles")
    .update({ notification_prefs: parsed.data })
    .eq("id", auth.userId);
  if (error) {
    return NextResponse.json(
      { data: null, success: false, message: "Could not save your choices." },
      { status: 500 },
    );
  }
  return NextResponse.json({ data: parsed.data, success: true });
}
