import { createClient } from '@supabase/supabase-js';

/**
 * Admin Supabase client — uses the service-role key (SUPABASE_SECRET_KEY).
 * Bypasses RLS. Only call from server-side API routes after manually
 * validating the caller's identity (token check, auth check, etc.).
 */
export const createAdminClient = () =>
  createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SECRET_KEY!,
  );
