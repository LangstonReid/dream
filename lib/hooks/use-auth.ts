'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState, useCallback } from 'react';

import { createClient } from '@/lib/supabase/client';

import type { User } from '@supabase/supabase-js';

/** Typed slice of the users_profiles row we expose throughout the app */
export interface UserProfile {
  id: string;
  email: string;
  name: string | null;
  photoUrl: string | null;
  tenantId: string | null;
  userRole: string;
}

interface UseAuthReturn {
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
  signOut: () => Promise<void>;
}

/**
 * Client-side hook exposing the current Supabase auth user, the full
 * users_profiles row as `profile`, and a signOut helper.
 * Both update automatically on auth state changes.
 */
export function useAuth(): UseAuthReturn {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  const supabase = createClient();

  const fetchProfile = useCallback(
    async (userId: string) => {
      const { data, error } = await supabase
        .from('users_profiles')
        .select('id, email, name, photo_url, tenant_id, user_role')
        .eq('id', userId)
        .single();

      if (!error && data) {
        setProfile({
          id: data.id,
          email: data.email,
          name: data.name ?? null,
          photoUrl: data.photo_url ?? null,
          tenantId: data.tenant_id ?? null,
          userRole: data.user_role,
        });
      } else {
        setProfile(null);
      }
    },
    [supabase]
  );

  useEffect(() => {
    // Fetch the current session on mount
    supabase.auth.getUser().then(async ({ data: { user } }) => {
      setUser(user);
      if (user) await fetchProfile(user.id);
      setLoading(false);
    });

    // Subscribe to auth state changes (sign in, sign out, token refresh)
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (_event, session) => {
      const authUser = session?.user ?? null;
      setUser(authUser);
      if (authUser) {
        await fetchProfile(authUser.id);
      } else {
        setProfile(null);
      }
      setLoading(false);
    });

    return () => subscription.unsubscribe();
  }, [supabase.auth, fetchProfile]);

  const signOut = useCallback(async (): Promise<void> => {
    await supabase.auth.signOut();
    setProfile(null);
    router.push('/login');
  }, [supabase.auth, router]);

  return { user, profile, loading, signOut };
}

