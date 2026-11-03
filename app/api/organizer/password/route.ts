import { createClient as createPlainClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { type NextRequest, NextResponse } from "next/server";

import { requireOrganizerAccount } from "@/lib/auth";
import {
  describePasswordRejection,
  validatePassword,
} from "@/lib/auth/password";
import { passwordChangeSchema } from "@/lib/organizer/profile-schema";
import { limitRequest } from "@/lib/rate-limit";
import { createClient } from "@/lib/supabase/server";

/** Change the organizer's password. The current password must be right. */

const REASONS = {
  short: "Too short. Ten characters or more.",
  common: "Too common. Try something only you would think of.",
  email: "That's your email. Pick something else.",
} as const;

function fail(status: number, message: string): NextResponse {
  return NextResponse.json({ success: false, message }, { status });
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  const auth = await requireOrganizerAccount();
  if (!auth.ok) return auth.response;

  const wait = await limitRequest(request, "organizer-password", {
    perIp: [30, 15 * 60],
    perKey: [auth.userId, 8, 15 * 60],
  });
  if (wait !== null) return fail(429, "Too many tries. Wait a few minutes.");

  const parsed = passwordChangeSchema.safeParse(
    await request.json().catch(() => null),
  );
  if (!parsed.success) return fail(400, "Enter your current and new password.");
  const { currentPassword, newPassword } = parsed.data;

  const verdict = validatePassword(newPassword, auth.email);
  if (!verdict.ok) return fail(400, REASONS[verdict.reason]);

  // Check the current password with a throwaway client, so the organizer's own
  // session is not touched.
  const checker = createPlainClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY ?? "",
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
  const check = await checker.auth.signInWithPassword({
    email: auth.email,
    password: currentPassword,
  });
  if (check.error) return fail(400, "Your current password is not right.");

  const supabase = createClient(cookies());
  const { error } = await supabase.auth.updateUser({ password: newPassword });
  if (error) {
    const rejection = describePasswordRejection(error);
    if (rejection.unexpected) console.error("Password change failed:", error);
    return fail(rejection.status, rejection.message);
  }
  return NextResponse.json({ success: true });
}
