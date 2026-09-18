import { cookies } from "next/headers";
import { type NextRequest, NextResponse } from "next/server";
import { usersService } from "@/lib/services";
import { createClient } from "@/lib/supabase/server";

import type { ApiResponse } from "@/types";
import type { UpdateUserInput, User } from "@/types/entities";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function GET(
  _request: NextRequest,
  { params }: RouteParams,
): Promise<NextResponse<ApiResponse<User>>> {
  const supabase = createClient(cookies());
  const { id } = await params;
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || user.id !== id) {
    return NextResponse.json(
      { data: null, success: false, message: "Unauthorized" },
      { status: 401 },
    );
  }
  const { data, error } = await usersService.getUser(supabase, id);

  if (error || !data) {
    return NextResponse.json(
      {
        data: null,
        success: false,
        message: error ?? "Not found",
      },
      { status: 404 },
    );
  }

  return NextResponse.json({ data, success: true });
}

export async function PATCH(
  request: NextRequest,
  { params }: RouteParams,
): Promise<NextResponse<ApiResponse<User>>> {
  const supabase = createClient(cookies());
  const { id } = await params;
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || user.id !== id) {
    return NextResponse.json(
      { data: null, success: false, message: "Unauthorized" },
      { status: 401 },
    );
  }
  const body = (await request.json()) as UpdateUserInput;

  const { data, error } = await usersService.updateUser(supabase, id, body);

  if (error || !data) {
    return NextResponse.json(
      {
        data: null,
        success: false,
        message: error ?? "Update failed",
      },
      { status: 500 },
    );
  }

  return NextResponse.json({ data, success: true });
}

export async function DELETE(
  _request: NextRequest,
  { params }: RouteParams,
): Promise<NextResponse<ApiResponse<null>>> {
  const supabase = createClient(cookies());
  const { id } = await params;
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || user.id !== id) {
    return NextResponse.json(
      { data: null, success: false, message: "Unauthorized" },
      { status: 401 },
    );
  }
  const { error } = await usersService.deleteUser(supabase, id);

  if (error) {
    return NextResponse.json(
      { data: null, success: false, message: error },
      { status: 500 },
    );
  }

  return NextResponse.json({ data: null, success: true });
}
