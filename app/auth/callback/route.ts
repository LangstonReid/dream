import { cookies } from "next/headers";
import { type NextRequest, NextResponse } from "next/server";

import { sendOrganizerWelcomeEmail } from "@/lib/email/send-organizer-welcome";
import { dashboardPathForRole, USER_ROLES } from "@/lib/home-route";
import { orchestrateEmailSend } from "@/lib/services/match-emails.service";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { SENT_STATUSES } from "@/types/entities";

/**
 * Auth callback route.
 * Supabase redirects here after:
 * - Magic link click
 * - Email confirmation link click
 * - Password reset link click
 *
 * Exchanges the ?code param for a real session, then redirects the user.
 */
export async function GET(request: NextRequest): Promise<NextResponse> {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = searchParams.get("next");

  if (!code) {
    return NextResponse.redirect(`${origin}/login?error=missing_code`);
  }

  const cookieStore = cookies();
  const supabase = createClient(cookieStore);

  const { data, error } = await supabase.auth.exchangeCodeForSession(code);

  if (error || !data.user) {
    return NextResponse.redirect(`${origin}/login?error=auth_failed`);
  }

  // If a specific next page is requested (e.g. password reset), go there.
  // Only same-origin paths: "next=//evil.com" or "next=https://..." is an open redirect.
  if (next && next.startsWith("/") && !next.startsWith("//")) {
    return NextResponse.redirect(`${origin}${next}`);
  }

  // Otherwise determine destination based on user role
  const { data: profile, error: profileError } = await supabase
    .from("users_profiles")
    .select("user_role, name, email")
    .eq("id", data.user.id)
    .maybeSingle<{ user_role: string; name: string | null; email: string }>();

  if (profileError) {
    console.error("Unable to resolve auth callback role", {
      userId: data.user.id,
      error: profileError.message,
    });
    await supabase.auth.signOut();
    return NextResponse.redirect(`${origin}/login?error=profile_unavailable`);
  }

  const role = profile?.user_role ?? USER_ROLES.USER;
  const destination = dashboardPathForRole(role);

  if (!destination) {
    await supabase.auth.signOut();
    return NextResponse.redirect(`${origin}/login?error=access_denied`);
  }

  // Email 05, fires once per organizer on first verified sign-in. The same
  // dedup check tells us whether to redirect the organizer to /dashboard with
  // a ?welcome=1 query param so the dashboard can fire its celebration overlay.
  let isFirstOrganizerSignIn = false;
  if (role === USER_ROLES.ORGANIZER) {
    const admin = createAdminClient();
    const { data: priorSends } = await admin
      .from("email_log")
      .select("id")
      .eq("user_id", data.user.id)
      .eq("email_type", "organizer_welcome")
      .in("status", SENT_STATUSES)
      .limit(1);

    if (!priorSends || priorSends.length === 0) {
      isFirstOrganizerSignIn = true;
      void orchestrateEmailSend(admin, {
        userId: data.user.id,
        emailType: "organizer_welcome",
        send: () =>
          sendOrganizerWelcomeEmail({
            to: profile?.email ?? data.user.email ?? "",
            firstName: profile?.name?.split(/\s+/)[0] ?? "",
          }),
      });
    }
  }

  const url = isFirstOrganizerSignIn
    ? `${origin}${destination}?welcome=1`
    : `${origin}${destination}`;

  return NextResponse.redirect(url);
}
