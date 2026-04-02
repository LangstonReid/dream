import { cookies } from 'next/headers';
import { NextResponse, type NextRequest } from 'next/server';

import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import type { ApiResponse } from '@/types';

export interface AdminActivityItem {
  id: string;
  action: string;
  metadata: Record<string, unknown> | null;
  createdAt: string;
  eventName: string | null;
  actorName: string | null;
  actorEmail: string | null;
}

export async function GET(
  _request: NextRequest,
): Promise<NextResponse<ApiResponse<AdminActivityItem[]>>> {
  // Auth + role check via session client
  const supabase = createClient(cookies());
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ data: null, success: false, message: 'Unauthorized' }, { status: 401 });
  }

  const { data: profile } = await supabase
    .from('users_profiles')
    .select('user_role')
    .eq('id', user.id)
    .single<{ user_role: string }>();

  if (profile?.user_role !== 'super_admin') {
    return NextResponse.json({ data: null, success: false, message: 'Forbidden' }, { status: 403 });
  }

  const admin = createAdminClient();

  const { data, error } = await admin
    .from('activity_log')
    .select(`
      id,
      action,
      metadata,
      created_at,
      events ( name )
    `)
    .order('created_at', { ascending: false })
    .limit(20);

  if (error) {
    return NextResponse.json(
      { data: null, success: false, message: error.message },
      { status: 500 }
    );
  }

  const items: AdminActivityItem[] = (data ?? []).map((row: {
    id: string;
    action: string;
    metadata: Record<string, unknown> | null;
    created_at: string;
    events: { name: string } | { name: string }[] | null;
  }) => {
    const meta = (row.metadata ?? {}) as Record<string, string>;
    const eventName = Array.isArray(row.events)
      ? (row.events[0]?.name ?? null)
      : (row.events?.name ?? null);
    return {
      id: row.id,
      action: row.action,
      metadata: row.metadata,
      createdAt: row.created_at,
      eventName,
      actorName: meta.actor_name ?? null,
      actorEmail: meta.actor_email ?? null,
    };
  });

  return NextResponse.json({ data: items, success: true });
}
