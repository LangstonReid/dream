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
import {
  DEMO_ORGANIZER_ID,
  endDemoCookie,
  inBrowserDemo,
} from "@/lib/demo/mode";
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

/**
 * Who the organizer demo shows as signed in. Not a session: there is nothing to
 * look up, and the demo never contacts Supabase.
 */
const DEMO_USER = {
  id: DEMO_ORGANIZER_ID,
  email: "priya@momentum.example",
  aud: "authenticated",
  app_metadata: {},
  user_metadata: {},
  created_at: new Date(0).toISOString(),
} as User;

const DEMO_PROFILE: UserProfile = {
  id: DEMO_ORGANIZER_ID,
  email: "priya@momentum.example",
  name: "Priya Shah",
  photoUrl: null,
  hostName: "Priya Shah",
  tenantId: null,
  userRole: "organizer",
};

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
    if (inBrowserDemo()) {
      setUser(DEMO_USER);
      setProfile(DEMO_PROFILE);
      setLoading(false);
      return;
    }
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
    if (inBrowserDemo()) return;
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

  // Through the sign-out route rather than a server action, so the proxy can
  // answer it. In the demo there is nothing to sign out of: leaving clears the
  // demo cookie.
  const signOut = useCallback(async (): Promise<void> => {
    if (inBrowserDemo()) {
      document.cookie = endDemoCookie();
      window.location.assign("/");
      return;
    }
    // Leave only once the session is really ended. If the request fails, stay
    // where you are: going to "/" with a live session would bounce straight
    // back to the dashboard and look like sign-out did nothing.
    try {
      const res = await fetch("/api/account/signout", { method: "POST" });
      if (!res.ok) return;
    } catch {
      return;
    }
    window.location.assign("/");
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
