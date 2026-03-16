import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";

import { createClient } from "@/lib/supabase/server";
import { givesService } from "@/lib/services";
import type { ApiResponse } from "@/types";
import type { Give, UpdateGiveInput } from "@/types/entities";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function GET(
  _request: NextRequest,
  { params }: RouteParams,
): Promise<NextResponse<ApiResponse<Give>>> {
  const supabase = createClient(cookies());
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json(
      { data: null as unknown as Give, success: false, message: "Unauthorized" },
      { status: 401 },
    );
  }

  const { id } = await params;
  const { data, error } = await givesService.getGive(supabase, id);

  if (error || !data)
    return NextResponse.json(
      {
        data: null as unknown as Give,
        success: false,
        message: error ?? "Not found",
      },
      { status: 404 },
    );
  return NextResponse.json({ data, success: true });
}

export async function PATCH(
  request: NextRequest,
  { params }: RouteParams,
): Promise<NextResponse<ApiResponse<Give>>> {
  const supabase = createClient(cookies());
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json(
      { data: null as unknown as Give, success: false, message: "Unauthorized" },
      { status: 401 },
    );
  }

  const { id } = await params;

  const { data: existing, error: fetchError } = await givesService.getGive(supabase, id);
  if (fetchError || !existing) {
    return NextResponse.json(
      { data: null as unknown as Give, success: false, message: "Not found" },
      { status: 404 },
    );
  }
  if (existing.userId !== user.id) {
    return NextResponse.json(
      { data: null as unknown as Give, success: false, message: "Forbidden" },
      { status: 403 },
    );
  }

  const body = (await request.json()) as UpdateGiveInput;

  const { data, error } = await givesService.updateGive(supabase, id, body);
  if (error || !data)
    return NextResponse.json(
      {
        data: null as unknown as Give,
        success: false,
        message: error ?? "Update failed",
      },
      { status: 500 },
    );
  return NextResponse.json({ data, success: true });
}

export async function DELETE(
  _request: NextRequest,
  { params }: RouteParams,
): Promise<NextResponse<ApiResponse<null>>> {
  const supabase = createClient(cookies());
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json(
      { data: null, success: false, message: "Unauthorized" },
      { status: 401 },
    );
  }

  const { id } = await params;

  const { data: existing, error: fetchError } = await givesService.getGive(supabase, id);
  if (fetchError || !existing) {
    return NextResponse.json(
      { data: null, success: false, message: "Not found" },
      { status: 404 },
    );
  }
  if (existing.userId !== user.id) {
    return NextResponse.json(
      { data: null, success: false, message: "Forbidden" },
      { status: 403 },
    );
  }

  const { error } = await givesService.deleteGive(supabase, id);

  if (error)
    return NextResponse.json(
      { data: null, success: false, message: error },
      { status: 500 },
    );
  return NextResponse.json({ data: null, success: true });
}
