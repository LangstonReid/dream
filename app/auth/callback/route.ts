import { cookies } from "next/headers";
import { type NextRequest, NextResponse } from "next/server";

import { sendOrganizerWelcomeEmail } from "@/lib/email/send-organizer-welcome";
import { orchestrateEmailSend } from "@/lib/services/match-emails.service";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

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

  // If a specific next page is requested (e.g. password reset), go there
  if (next) {
    return NextResponse.redirect(`${origin}${next}`);
  }

  // Otherwise determine destination based on user role
  const { data: profile } = await supabase
    .from("users_profiles")
    .select("user_role, name, email")
    .eq("id", data.user.id)
    .single<{ user_role: string; name: string | null; email: string }>();

  const role = profile?.user_role ?? "organizer";

  // Email 05 — fires once per organizer on first verified sign-in. The same
  // dedup check tells us whether to redirect the organizer to /dashboard with
  // a ?welcome=1 query param so the dashboard can fire its celebration overlay.
  let isFirstOrganizerSignIn = false;
  if (role === "organizer") {
    const admin = createAdminClient();
    const { data: priorSends } = await admin
      .from("email_log")
      .select("id")
      .eq("user_id", data.user.id)
      .eq("email_type", "organizer_welcome")
      .eq("status", "sent")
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

  const destination = role === "super_admin" ? "/admin" : "/dashboard";
  const url = isFirstOrganizerSignIn
    ? `${origin}${destination}?welcome=1`
    : `${origin}${destination}`;

  return NextResponse.redirect(url);
}
