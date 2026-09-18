import { cookies } from "next/headers";
import { type NextRequest, NextResponse } from "next/server";

import { createClient } from "@/lib/supabase/server";

/** Sign out. `?everywhere=1` revokes every session for this user. */
export async function POST(request: NextRequest): Promise<NextResponse> {
  const supabase = createClient(cookies());
  const everywhere = request.nextUrl.searchParams.get("everywhere") === "1";
  await supabase.auth.signOut({ scope: everywhere ? "global" : "local" });
  return NextResponse.json({ success: true });
}
