import { createClient } from "@supabase/supabase-js";

import { supabaseEnv, supabaseServerEnv } from "@/lib/constants/env";
import type { Database } from "@/types/database";
import { fetchRetryingConnect } from "./retry-fetch";

/**
 * Admin Supabase client using the secret key. Bypasses RLS.
 * Only call from server code after the caller's identity has been verified.
 */
export const createAdminClient = () =>
  createClient<Database>(
    supabaseEnv().NEXT_PUBLIC_SUPABASE_URL,
    supabaseServerEnv().SUPABASE_SECRET_KEY,
    {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { fetch: fetchRetryingConnect },
    },
  );
