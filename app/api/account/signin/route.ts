import { cookies } from "next/headers";
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { destinationFor } from "@/lib/auth/person";
import { limitRequest } from "@/lib/rate-limit";
import { createClient } from "@/lib/supabase/server";

const schema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1).max(200),
  next: z.string().optional(),
});

/**
 * Password sign-in for organizers and attendees alike. Sets the Supabase
 * session cookie and returns where to go. 10 attempts per 15 minutes per
 * email, then only the link path works.
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
  const parsed = schema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json(
      { success: false, message: "Enter your email and password." },
      { status: 400 },
    );
  }
  const { email, password, next } = parsed.data;

  const wait = await limitRequest(request, "account-signin", {
    perIp: [40, 15 * 60],
    perKey: [email, 10, 15 * 60],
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

  const supabase = createClient(cookies());
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });
  if (error || !data.user) {
    return NextResponse.json(
      {
        success: false,
        message: "That password doesn't match. Try again or use a link.",
      },
      { status: 401 },
    );
  }

  const destination = await destinationFor(data.user.id, data.user.email, {
    next,
  });
  return NextResponse.json({ success: true, data: { destination } });
}
