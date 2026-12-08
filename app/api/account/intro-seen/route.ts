import { NextResponse } from "next/server";

import { requirePerson } from "@/lib/auth/person";
import { createAdminClient } from "@/lib/supabase/admin";

/** The Dream handoff has played for this person. It never plays again. */
export async function POST(): Promise<NextResponse> {
  const auth = await requirePerson();
  if (!auth.ok) {
    return NextResponse.json(
      { success: false, message: auth.message },
      { status: auth.status },
    );
  }
  const admin = createAdminClient();
  await admin
    .from("people")
    .update({ home_intro_seen_at: new Date().toISOString() })
    .eq("id", auth.person.id)
    .is("home_intro_seen_at", null);
  return NextResponse.json({ success: true });
}
