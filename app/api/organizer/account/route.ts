import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { requireOrganizerAccount } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

/**
 * Close the signed-in organizer's account, and end every way back in.
 *
 * - The profile is marked deleted and inactive, and the organizer leaves their
 *   organization, so nothing resolves them as an organizer any more.
 * - They are signed out on every device.
 * - The login is banned in Supabase Auth, which refuses every way in at once:
 *   password, emailed link, Google, and refreshing an old session. One ban
 *   covers the sign-in paths without each of them having to check the flag.
 *
 * Nothing is deleted. The events stay with the organization and its other
 * organizers. To undo it, clear the ban (`ban_duration: "none"`), the flags,
 * and add the membership back.
 */

/** About 100 years: Supabase Auth takes a duration, not "forever". */
const BAN_FOR = "876000h";

export async function DELETE(): Promise<NextResponse> {
  const auth = await requireOrganizerAccount();
  if (!auth.ok) return auth.response;

  const admin = createAdminClient();
  const fail = () =>
    NextResponse.json(
      { success: false, message: "Could not close your account." },
      { status: 500 },
    );

  const { error: profileError } = await admin
    .from("users_profiles")
    .update({
      is_deleted: true,
      is_active: false,
      deleted_at: new Date().toISOString(),
    })
    .eq("id", auth.userId);
  if (profileError) return fail();

  const { error: memberError } = await admin
    .from("organization_members")
    .delete()
    .eq("user_id", auth.userId);
  if (memberError) return fail();

  // Sign out before the ban, while this session can still do it.
  await createClient(cookies()).auth.signOut({ scope: "global" });

  const { error: banError } = await admin.auth.admin.updateUserById(
    auth.userId,
    { ban_duration: BAN_FOR },
  );
  if (banError) {
    console.error(`Could not ban the closed account ${auth.userId}`, banError);
    return fail();
  }
  return NextResponse.json({ success: true });
}
