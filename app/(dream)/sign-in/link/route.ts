import { cookies } from "next/headers";
import { after, type NextRequest, NextResponse } from "next/server";

import { destinationFor, safeNextPath } from "@/lib/auth/person";
import { requestOrigin } from "@/lib/auth/request-origin";
import {
  activateVerifiedAttendees,
  markEmailVerified,
} from "@/lib/services/attendee-verification.service";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

/**
 * Where every emailed account link lands.
 *
 * Exchanges the one-time token_hash for a session, then routes: a recovery
 * link or an account without a password goes to /set-password; otherwise to
 * `next`, /choose for people with both roles, or /home. A used or expired
 * link goes to /sign-in/expired. Works in whichever browser opens it.
 */
export async function GET(request: NextRequest): Promise<NextResponse> {
  const origin = requestOrigin(request);
  const tokenHash = request.nextUrl.searchParams.get("token_hash");
  const type = request.nextUrl.searchParams.get("type");
  const next = safeNextPath(request.nextUrl.searchParams.get("next"));

  if (!tokenHash || (type !== "magiclink" && type !== "recovery")) {
    return NextResponse.redirect(`${origin}/sign-in/expired`);
  }

  const supabase = createClient(cookies());
  const { data, error } = await supabase.auth.verifyOtp({
    type,
    token_hash: tokenHash,
  });
  if (error || !data.user) {
    return NextResponse.redirect(`${origin}/sign-in/expired`);
  }

  // A link that reached this inbox proves the address, so anything a guest
  // finished under it while pending now counts.
  if (data.user.email) {
    const admin = createAdminClient();
    const verified = await markEmailVerified(admin, data.user.email);
    if (verified.length > 0) {
      after(() => activateVerifiedAttendees(admin, verified));
    }
  }

  if (type === "recovery") {
    const params = new URLSearchParams({ mode: "reset" });
    if (next) params.set("next", next);
    return NextResponse.redirect(`${origin}/set-password?${params}`);
  }

  const destination = await destinationFor(data.user.id, data.user.email, {
    requirePassword: true,
    next,
  });
  return NextResponse.redirect(`${origin}${destination}`);
}
