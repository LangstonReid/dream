import { cookies } from 'next/headers';
import { NextResponse, type NextRequest } from 'next/server';

import { createClient } from '@/lib/supabase/server';
import { usersService } from '@/services/supabase';
import type { ApiResponse } from '@/types';
import type { User, CreateUserInput } from '@/types/entities';

export async function GET(request: NextRequest): Promise<NextResponse<ApiResponse<User[]>>> {
  const supabase = createClient(cookies());
  const { searchParams } = new URL(request.url);
  const tenantId = searchParams.get('tenantId');

  if (!tenantId) {
    return NextResponse.json({ data: [], success: false, message: 'tenantId is required' }, { status: 400 });
  }

  const { data, error } = await usersService.getUsersByTenant(supabase, tenantId);

  if (error || !data) {
    return NextResponse.json({ data: [], success: false, message: error ?? 'Unknown error' }, { status: 500 });
  }

  return NextResponse.json({ data, success: true });
}

export async function POST(request: NextRequest): Promise<NextResponse<ApiResponse<User>>> {
  const supabase = createClient(cookies());
  const body = (await request.json()) as CreateUserInput;

  if (!body.email || !body.tenantId) {
    return NextResponse.json(
      { data: null as unknown as User, success: false, message: 'email and tenantId are required' },
      { status: 400 }
    );
  }

  const { data, error } = await usersService.createUser(supabase, body);

  if (error || !data) {
    return NextResponse.json(
      { data: null as unknown as User, success: false, message: error ?? 'Unknown error' },
      { status: 500 }
    );
  }

  return NextResponse.json({ data, success: true }, { status: 201 });
}
