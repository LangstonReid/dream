import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { passwordModeFor, sendAccountLink } from "@/lib/auth/person";
import { limitRequest } from "@/lib/rate-limit";

const schema = z.object({
  email: z.string().trim().toLowerCase().email(),
  next: z.string().optional(),
});

/**
 * Step one of sign-in. Given an email, say whether to show a password field
 * ("password") or send a link ("link"). When the answer is "link", the link
 * is already on its way when this responds: a create-password link for an
 * account without one, a sign-in link otherwise, and for an address with no
 * account an email saying so. The HTTP response is identical for known and
 * unknown addresses; only the email differs.
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
  const wait = await limitRequest(request, "account-check", {
    perIp: [30, 60 * 60],
  });
  if (wait !== null) {
    return NextResponse.json(
      {
        success: false,
        message: "Too many tries. Wait a minute or use a link.",
      },
      { status: 429 },
    );
  }

  const parsed = schema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json(
      { success: false, message: "Enter a valid email address." },
      { status: 400 },
    );
  }
  const { email, next } = parsed.data;

  const started = Date.now();
  const mode = await passwordModeFor(email);
  if (mode === "link") {
    await sendAccountLink(email, "signin", next ?? null);
  }
  // Even out timing between the two branches.
  const elapsed = Date.now() - started;
  if (elapsed < 400) await new Promise((r) => setTimeout(r, 400 - elapsed));

  return NextResponse.json({ success: true, data: { mode } });
}
