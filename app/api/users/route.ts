import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";

import { createClient } from "@/lib/supabase/server";
import { usersService } from "@/lib/services/supabase";
import type { ApiResponse } from "@/types";
import type { User } from "@/types/entities";

export async function GET(
  request: NextRequest,
): Promise<NextResponse<ApiResponse<User[]>>> {
  const supabase = createClient(cookies());
  const { searchParams } = new URL(request.url);
  const tenantId = searchParams.get("tenantId");

  if (!tenantId) {
    return NextResponse.json(
      { data: [], success: false, message: "tenantId is required" },
      { status: 400 },
    );
  }

  const { data, error } = await usersService.getUsersByTenant(
    supabase,
    tenantId,
  );

  if (error || !data) {
    return NextResponse.json(
      { data: [], success: false, message: error ?? "Unknown error" },
      { status: 500 },
    );
  }

  return NextResponse.json({ data, success: true });
}
