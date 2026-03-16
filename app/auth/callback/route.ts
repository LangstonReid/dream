import { cookies } from 'next/headers';
import { type NextRequest, NextResponse } from 'next/server';

import { createClient } from '@/lib/supabase/server';

/**
 * Auth callback route.
 * Supabase redirects here after:
 * - Magic link click
 * - Email confirmation link click
 * - Password reset link click
 *
 * Exchanges the ?code param for a real session, then redirects the user.
 */
export async function GET(request: NextRequest): Promise<NextResponse> {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  const next = searchParams.get('next');

  if (!code) {
    return NextResponse.redirect(`${origin}/login?error=missing_code`);
  }

  const cookieStore = cookies();
  const supabase = createClient(cookieStore);

  const { data, error } = await supabase.auth.exchangeCodeForSession(code);

  if (error || !data.user) {
    return NextResponse.redirect(`${origin}/login?error=auth_failed`);
  }

  // If a specific next page is requested (e.g. password reset), go there
  if (next) {
    return NextResponse.redirect(`${origin}${next}`);
  }

  // Otherwise determine destination based on user role
  const { data: profile } = await supabase
    .from('users_profiles')
    .select('user_role')
    .eq('id', data.user.id)
    .single();

  const role = profile?.user_role ?? 'organizer';
  const destination = role === 'super_admin' ? '/admin' : '/dashboard';

  return NextResponse.redirect(`${origin}${destination}`);
}
