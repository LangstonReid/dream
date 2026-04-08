import { cookies } from 'next/headers';
import { NextResponse, type NextRequest } from 'next/server';

import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import type { ApiResponse } from '@/types';

export interface AdminAttendee {
  id: string;
  name: string;
  email: string;
  occupation: string | null;
  eventId: string;
  eventName: string;
  tenantId: string | null;
  dreams: { id: string; description: string }[];
  gives: { id: string; description: string }[];
}

export async function GET(
  _request: NextRequest,
): Promise<NextResponse<ApiResponse<AdminAttendee[]>>> {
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

  const [attendeesRes, eventsRes, dreamsRes, givesRes] = await Promise.all([
    admin
      .from('event_attendees')
      .select('id, name, email, event_id, tenant_id, attendee_profiles(full_name, occupation)')
      .order('name', { ascending: true }),
    admin.from('events').select('id, name'),
    admin.from('dreams').select('id, attendee_id, description'),
    admin.from('gives').select('id, attendee_id, description'),
  ]);

  const eventMap = new Map(
    ((eventsRes.data ?? []) as Array<{ id: string; name: string }>).map((e) => [e.id, e.name])
  );

  const dreamsByAttendee = new Map<string, { id: string; description: string }[]>();
  for (const d of (dreamsRes.data ?? []) as Array<{ id: string; attendee_id: string | null; description: string }>) {
    if (!d.attendee_id) continue;
    const list = dreamsByAttendee.get(d.attendee_id) ?? [];
    list.push({ id: d.id, description: d.description });
    dreamsByAttendee.set(d.attendee_id, list);
  }

  const givesByAttendee = new Map<string, { id: string; description: string }[]>();
  for (const g of (givesRes.data ?? []) as Array<{ id: string; attendee_id: string | null; description: string }>) {
    if (!g.attendee_id) continue;
    const list = givesByAttendee.get(g.attendee_id) ?? [];
    list.push({ id: g.id, description: g.description });
    givesByAttendee.set(g.attendee_id, list);
  }

  const result: AdminAttendee[] = (attendeesRes.data ?? []).map((a: {
    id: string;
    name: string;
    email: string;
    event_id: string;
    tenant_id: string | null;
    attendee_profiles?: Array<{ full_name: string; occupation: string | null }> | { full_name: string; occupation: string | null } | null;
  }) => {
    const ap = Array.isArray(a.attendee_profiles) ? a.attendee_profiles[0] : a.attendee_profiles;
    return {
      id: a.id,
      name: ap?.full_name ?? a.name,
      email: a.email,
      occupation: ap?.occupation ?? null,
      eventId: a.event_id,
      eventName: eventMap.get(a.event_id) ?? '',
      tenantId: a.tenant_id,
      dreams: dreamsByAttendee.get(a.id) ?? [],
      gives: givesByAttendee.get(a.id) ?? [],
    };
  });

  return NextResponse.json({ data: result, success: true });
}
