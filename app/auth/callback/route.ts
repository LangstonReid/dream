import { cookies } from "next/headers";
import { after, type NextRequest, NextResponse } from "next/server";

import { isVerifiedGoogleUser, resolveGoogleAccount } from "@/lib/auth/google";
import { destinationFor, safeNextPath } from "@/lib/auth/person";
import { requestOrigin } from "@/lib/auth/request-origin";
import { sendOrganizerWelcomeEmail } from "@/lib/email/send-organizer-welcome";
import { dashboardPathForRole, USER_ROLES } from "@/lib/home-route";
import {
  activateVerifiedAttendees,
  markEmailVerified,
} from "@/lib/services/attendee-verification.service";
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
 * - Return from Google (`?provider=google`)
 *
 * Exchanges the ?code param for a real session, then redirects the user.
 * Failures from the Google flow go back to the sign-in page, which says so.
 */
export async function GET(request: NextRequest): Promise<NextResponse> {
  const { searchParams } = new URL(request.url);
  const origin = requestOrigin(request);
  const code = searchParams.get("code");
  const next = searchParams.get("next");
  const isGoogle = searchParams.get("provider") === "google";

  if (!code) {
    // Cancelling on Google's consent screen lands here with no code.
    return NextResponse.redirect(
      isGoogle
        ? `${origin}/sign-in?error=google_failed`
        : `${origin}/login?error=missing_code`,
    );
  }

  const cookieStore = cookies();
  const supabase = createClient(cookieStore);

  const { data, error } = await supabase.auth.exchangeCodeForSession(code);

  if (error || !data.user) {
    return NextResponse.redirect(
      isGoogle
        ? `${origin}/sign-in?error=google_failed`
        : `${origin}/login?error=auth_failed`,
    );
  }

  if (isGoogle) {
    if (!isVerifiedGoogleUser(data.user)) {
      await supabase.auth.signOut();
      return NextResponse.redirect(`${origin}/sign-in?error=google_unverified`);
    }
    // Google has vouched for this address, so anything finished under it
    // while pending now counts.
    if (data.user.email) {
      const admin = createAdminClient();
      const verified = await markEmailVerified(admin, data.user.email);
      if (verified.length > 0) {
        after(() => activateVerifiedAttendees(admin, verified));
      }
    }
    let account: Awaited<ReturnType<typeof resolveGoogleAccount>>;
    try {
      account = await resolveGoogleAccount(data.user);
    } catch (err) {
      console.error("Google account setup failed", err);
      await supabase.auth.signOut();
      return NextResponse.redirect(`${origin}/sign-in?error=google_failed`);
    }
    if (account.kind === "organizer_email_not_linked") {
      await supabase.auth.signOut();
      return NextResponse.redirect(
        `${origin}/sign-in?error=google_organizer_email`,
      );
    }
    // Organizers carry on through the organizer flow below. Everyone else is
    // an attendee: a brand-new one starts onboarding, the rest go to Home.
    if (account.kind === "attendee") {
      const destination =
        account.created && !safeNextPath(next)
          ? "/join/onboarding"
          : await destinationFor(data.user.id, data.user.email, { next });
      return NextResponse.redirect(`${origin}${destination}`);
    }
    // Someone who is both an organizer and an attendee chooses where to go.
    const both = await destinationFor(data.user.id, data.user.email, { next });
    if (both === "/choose") return NextResponse.redirect(`${origin}/choose`);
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
