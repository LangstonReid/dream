import { createServerClient } from "@supabase/ssr";
import { type cookies, headers } from "next/headers";

import { supabaseEnv } from "@/lib/constants/env";
import type { Database } from "@/types/database";

/**
 * Supabase records a session's user agent from the request that creates it.
 * Sign-in runs on the server, so without this every session would read as this
 * server. Passing the browser's own user agent through lets the account page
 * name each signed-in device ("Chrome on Mac"). Outside a request there is no
 * browser to forward, and the call goes out unchanged.
 */
const withBrowserUserAgent: typeof fetch = async (input, init) => {
  let userAgent: string | null = null;
  try {
    userAgent = (await headers()).get("user-agent");
  } catch {
    // Not inside a request.
  }
  if (!userAgent) return fetch(input, init);
  const merged = new Headers(init?.headers);
  merged.set("user-agent", userAgent);
  return fetch(input, { ...init, headers: merged });
};

export const createClient = (cookieStore: ReturnType<typeof cookies>) => {
  const {
    NEXT_PUBLIC_SUPABASE_URL: url,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY: key,
  } = supabaseEnv();
  return createServerClient<Database>(url, key, {
    global: { fetch: withBrowserUserAgent },
    cookies: {
      async getAll() {
        return (await cookieStore).getAll();
      },
      async setAll(cookiesToSet) {
        try {
          const store = await cookieStore;
          for (const { name, value, options } of cookiesToSet) {
            store.set(name, value, options);
          }
        } catch {
          // Called from a Server Component. Safe to ignore when middleware
          // refreshes sessions.
        }
      },
    },
  });
};
