"use client";

import type { User } from "@supabase/supabase-js";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { signOut as serverSignOut } from "@/lib/supabase/actions";
import { createClient } from "@/lib/supabase/client";

export interface UserProfile {
  id: string;
  email: string;
  name: string | null;
  photoUrl: string | null;
  /** The organizer's default host name, used when an event sets none. */
  hostName: string | null;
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

export function AuthProvider({
  children,
}: {
  children: React.ReactNode;
}): React.ReactElement {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const supabase = useRef(createClient()).current;

  const fetchProfile = useCallback(
    async (userId: string, retries = 2) => {
      const { data } = await supabase
        .from("users_profiles")
        .select("id, email, name, photo_url, host_name, tenant_id, user_role")
        .eq("id", userId)
        .single();

      if (data) {
        setProfile({
          id: data.id,
          email: data.email,
          name: data.name ?? null,
          photoUrl: data.photo_url ?? null,
          hostName: data.host_name ?? null,
          tenantId: data.tenant_id ?? null,
          userRole: data.user_role,
        });
      } else if (retries > 0) {
        // Profile may not be ready yet (DB trigger lag), retry after a short delay
        await new Promise((r) => setTimeout(r, 1000));
        return fetchProfile(userId, retries - 1);
      } else {
        // Query returned no data after retries, clear any stale profile
        // so the auth guard in protected pages can react (redirect to /login).
        setProfile(null);
      }
    },
    [supabase],
  );

  useEffect(() => {
    // onAuthStateChange fires INITIAL_SESSION on mount (from localStorage/cookies),
    // then TOKEN_REFRESHED / SIGNED_IN / SIGNED_OUT as the session changes.
    // This single path handles both initial load and subsequent auth events,
    // avoiding the race condition caused by running getUser() concurrently.
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (_, session) => {
      const authUser = session?.user ?? null;
      setUser(authUser);
      if (authUser) {
        try {
          await fetchProfile(authUser.id);
        } finally {
          // Always unblock the UI, if fetchProfile throws (network error, RLS, etc.)
          // we still need to stop loading so the auth guard can redirect.
          setLoading(false);
        }
      } else {
        setProfile(null);
        setLoading(false);
      }
    });

    return () => subscription.unsubscribe();
  }, [supabase, fetchProfile]);

  const refresh = useCallback(async (): Promise<void> => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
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
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
