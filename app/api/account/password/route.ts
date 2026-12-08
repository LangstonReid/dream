import { cookies } from "next/headers";
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import {
  describePasswordRejection,
  validatePassword,
} from "@/lib/auth/password";
import { destinationFor, logActivity, personForUser } from "@/lib/auth/person";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

const schema = z.object({
  password: z.string().min(1).max(200),
  next: z.string().nullish(),
});

const REASONS: Record<"short" | "common" | "email", string> = {
  short: "Too short. Ten characters or more.",
  common: "Too common. Try something only you would think of.",
  email: "That's your email. Pick something else.",
};

/** Set or change the signed-in user's password. */
export async function POST(request: NextRequest): Promise<NextResponse> {
  const supabase = createClient(cookies());
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json(
      { success: false, message: "Sign in to continue." },
      { status: 401 },
    );
  }

  const parsed = schema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json(
      { success: false, message: REASONS.short },
      { status: 400 },
    );
  }
  const verdict = validatePassword(parsed.data.password, user.email);
  if (!verdict.ok) {
    return NextResponse.json(
      { success: false, message: REASONS[verdict.reason] },
      { status: 400 },
    );
  }

  const { error } = await supabase.auth.updateUser({
    password: parsed.data.password,
  });
  if (error) {
    const rejection = describePasswordRejection(error);
    // Only the unexpected ones are worth a log line. A weak or reused
    // password is the person's to fix.
    if (rejection.unexpected) console.error("Password change failed:", error);
    return NextResponse.json(
      { success: false, message: rejection.message },
      { status: rejection.status },
    );
  }

  const person = await personForUser(user.id, user.email);
  if (person) {
    const admin = createAdminClient();
    await admin
      .from("people")
      .update({ password_set_at: new Date().toISOString() })
      .eq("id", person.id);
    await logActivity(person.id, null, "password_set");
  }

  const destination = await destinationFor(user.id, user.email, {
    next: parsed.data.next,
  });
  return NextResponse.json({ success: true, data: { destination } });
}
