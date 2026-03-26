'use client';

import { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';

import { signOut as serverSignOut } from '@/lib/supabase/actions';
import { createClient } from '@/lib/supabase/client';

import type { User } from '@supabase/supabase-js';

export interface UserProfile {
  id: string;
  email: string;
  name: string | null;
  photoUrl: string | null;
  tenantId: string | null;
  userRole: string;
}

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
  signOut: () => Promise<void>;
  refresh: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }): React.ReactElement {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const supabase = useRef(createClient()).current;

  const fetchProfile = useCallback(
    async (userId: string) => {
      const { data } = await supabase
        .from('users_profiles')
        .select('id, email, name, photo_url, tenant_id, user_role')
        .eq('id', userId)
        .single();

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
    },
    [supabase]
  );

  useEffect(() => {
    // Initialize from existing session once at app start
    supabase.auth.getUser().then(({ data: { user } }) => {
      setUser(user);
      if (user) {
        fetchProfile(user.id).finally(() => setLoading(false));
      } else {
        setLoading(false);
      }
    });

    // Keep in sync with login / logout events
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (_, session) => {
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
  }, [supabase, fetchProfile]);

  const refresh = useCallback(async (): Promise<void> => {
    const { data: { user } } = await supabase.auth.getUser();
    setUser(user);
    if (user) {
      await fetchProfile(user.id);
    } else {
      setProfile(null);
    }
  }, [supabase, fetchProfile]);

  const signOut = useCallback(async (): Promise<void> => {
    await serverSignOut();
  }, []);

  return (
    <AuthContext.Provider value={{ user, profile, loading, signOut, refresh }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
