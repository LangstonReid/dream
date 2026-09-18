import { createServerClient } from "@supabase/ssr";
import type { cookies } from "next/headers";

import { supabaseEnv } from "@/lib/constants/env";
import type { Database } from "@/types/database";

export const createClient = (cookieStore: ReturnType<typeof cookies>) => {
  const {
    NEXT_PUBLIC_SUPABASE_URL: url,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY: key,
  } = supabaseEnv();
  return createServerClient<Database>(url, key, {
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
