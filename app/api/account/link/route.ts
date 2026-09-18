import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { sendAccountLink } from "@/lib/auth/person";
import { limitRequest } from "@/lib/rate-limit";

const schema = z.object({
  email: z.string().trim().toLowerCase().email(),
  purpose: z.enum(["signin", "reset"]).default("signin"),
  next: z.string().optional(),
});

/**
 * Send (or resend) a sign-in or password-reset link. Uniform response for
 * every address. 5 per hour per email, 20 per hour per IP.
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
  const body = await request.json().catch(() => ({}));
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { success: false, message: "Enter a valid email address." },
      { status: 400 },
    );
  }
  const { email, purpose, next } = parsed.data;

  const wait = await limitRequest(request, "account-link", {
    perIp: [20, 60 * 60],
    perKey: [email, 5, 60 * 60],
  });
  if (wait !== null) {
    return NextResponse.json(
      {
        success: false,
        message: "Check your spam folder or try a different email.",
      },
      { status: 429 },
    );
  }

  await sendAccountLink(email, purpose, next ?? null);
  return NextResponse.json({ success: true });
}
