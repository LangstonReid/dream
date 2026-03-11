import { createBrowserClient } from '@supabase/ssr';

import { env } from '@/lib/constants/env';

// eslint-disable-next-line @typescript-eslint/explicit-function-return-type
export function createClient() {
  return createBrowserClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
}
