import { cookies } from "next/headers";
import { type NextRequest, NextResponse } from "next/server";

import { destinationFor } from "@/lib/auth/person";
import { requestOrigin } from "@/lib/auth/request-origin";
import { createClient } from "@/lib/supabase/server";

/** Where should the signed-in user go? Redirects there. */
export async function GET(request: NextRequest): Promise<NextResponse> {
  const supabase = createClient(cookies());
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const origin = requestOrigin(request);
  if (!user) return NextResponse.redirect(`${origin}/sign-in`);
  const destination = await destinationFor(user.id, user.email, {
    next: request.nextUrl.searchParams.get("next"),
  });
  return NextResponse.redirect(`${origin}${destination}`);
}
