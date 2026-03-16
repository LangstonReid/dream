'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState, useCallback, useRef } from 'react';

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
  
  // Use a ref to ensure we use the same supabase client instance
  const supabase = useRef(createClient()).current;

  const fetchProfile = useCallback(
    async (userId: string) => {
      try {
        const { data, error } = await supabase
          .from('users_profiles')
          .select('id, email, name, photo_url, tenant_id, user_role')
          .eq('id', userId)
          .single();

        if (error) {
          console.error('[useAuth] Error fetching profile:', error.message);
          setProfile(null);
          return;
        }

        if (data) {
          setProfile({
            id: data.id,
            email: data.email,
            name: data.name ?? null,
            photoUrl: data.photo_url ?? null,
            tenantId: data.tenant_id ?? null,
            userRole: data.user_role,
          });
        }
      } catch (err) {
        console.error('[useAuth] Unexpected error fetching profile:', err);
        setProfile(null);
      }
    },
    [supabase]
  );

  useEffect(() => {
    let mounted = true;

    const initAuth = async () => {
      try {
        const { data: { user }, error } = await supabase.auth.getUser();
        
        if (error) {
           console.warn('[useAuth] getUser error (expected if not logged in):', error.message);
        }

        if (mounted) {
          setUser(user);
          if (user) {
            await fetchProfile(user.id);
          }
        }
      } catch (err) {
        console.error('[useAuth] initAuth error:', err);
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    };

    initAuth();

    // Subscribe to auth state changes
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (event, session) => {
      console.log('[useAuth] Auth state changed:', event);
      const authUser = session?.user ?? null;
      
      if (mounted) {
        setUser(authUser);
        if (authUser) {
          await fetchProfile(authUser.id);
        } else {
          setProfile(null);
        }
        setLoading(false);
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [supabase, fetchProfile]);

  const signOut = useCallback(async (): Promise<void> => {
    try {
      await supabase.auth.signOut();
      setProfile(null);
      setUser(null);
      router.push('/login');
    } catch (err) {
      console.error('[useAuth] Sign out error:', err);
    }
  }, [supabase, router]);

  return { user, profile, loading, signOut };
}

