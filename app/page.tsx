import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { Landing } from "@/components/landing/landing";
import { dashboardPathForRole } from "@/lib/home-route";
import { isSupabaseAuthCookie } from "@/lib/supabase/auth-cookies";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Dream",
  description:
    "Dream asks each person in your community what they're after and what they can give, then introduces the two who can help each other.",
};

/**
 * The public page. Signed-in organizers and super admins go straight to
 * their dashboard; everyone else sees the landing page.
 */
export default async function Home(): Promise<React.ReactElement> {
  const cookieStore = cookies();
  const hasAuthCookie = (await cookieStore)
    .getAll()
    .some((cookie) => isSupabaseAuthCookie(cookie.name));

  if (hasAuthCookie) {
    const supabase = createClient(cookieStore);
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (user) {
      const { data: profile, error: profileError } = await supabase
        .from("users_profiles")
        .select("user_role")
        .eq("id", user.id)
        .maybeSingle<{ user_role: string | null }>();

      if (profileError) {
        console.error("Unable to resolve homepage redirect role", {
          userId: user.id,
          error: profileError.message,
        });
      } else {
        const dashboardPath = dashboardPathForRole(profile?.user_role);

        if (dashboardPath) redirect(dashboardPath);
      }
    }
  }

  return <Landing />;
}
