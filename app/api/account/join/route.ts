import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { ensureAuthUser, sendAccountLink } from "@/lib/auth/person";
import { limitRequest } from "@/lib/rate-limit";
import { createAdminClient } from "@/lib/supabase/admin";

const schema = z.object({
  email: z.string().trim().toLowerCase().email(),
  firstName: z.string().trim().min(1).max(80),
});

/**
 * Self-signup without an invite. Creates the person and auth user, then
 * emails a link that lands signed in on /join/onboarding. If the email
 * already has an account, the link that arrives is a normal sign-in link, so
 * the page reveals nothing.
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
  const parsed = schema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json(
      { success: false, message: "Enter your first name and a valid email." },
      { status: 400 },
    );
  }
  const { email, firstName } = parsed.data;

  const wait = await limitRequest(request, "account-join", {
    perIp: [10, 60 * 60],
    perKey: [email, 5, 60 * 60],
  });
  if (wait !== null) {
    return NextResponse.json(
      {
        success: false,
        message: "Too many tries. Wait a minute and try again.",
      },
      { status: 429 },
    );
  }

  const admin = createAdminClient();
  const { data: existing } = await admin
    .from("people")
    .select("id")
    .eq("email", email)
    .maybeSingle<{ id: string }>();

  if (!existing) {
    await ensureAuthUser(email, firstName);
  }
  await sendAccountLink(email, "signin", existing ? null : "/join/onboarding");

  return NextResponse.json({ success: true });
}
