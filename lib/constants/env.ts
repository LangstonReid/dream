import { z } from 'zod';

const envSchema = z.object({
  // Application
  NEXT_PUBLIC_APP_NAME: z.string().min(1).default('NextJS Boilerplate'),
  NEXT_PUBLIC_APP_URL: z.string().url().default('http://localhost:3000'),

  // API
  NEXT_PUBLIC_API_URL: z.string().url().default('http://localhost:3000/api'),

  // Supabase
  NEXT_PUBLIC_SUPABASE_URL: z.string().min(1, 'Supabase URL is required'),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1, 'Supabase Anon Key is required'),
  SUPABASE_SERVICE_ROLE_KEY: z.string().optional(),

  // OpenAI
  OPENAI_API_KEY: z.string().min(1, 'OpenAI API Key is required'),

  // Stripe
  STRIPE_SECRET_KEY: z.string().min(1, 'Stripe Secret Key is required'),
  NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: z.string().min(1, 'Stripe Publishable Key is required'),
  STRIPE_WEBHOOK_SECRET: z.string().optional(),
});

/**
 * Validate `process.env` against our schema.
 *
 * In Next.js, `process.env` might contain variables that are only available
 * on the server unless prefixed with `NEXT_PUBLIC_`.
 */
const _env = envSchema.safeParse({
  NEXT_PUBLIC_APP_NAME: process.env.NEXT_PUBLIC_APP_NAME,
  NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
  NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL,

  NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,

  OPENAI_API_KEY: process.env.OPENAI_API_KEY,

  STRIPE_SECRET_KEY: process.env.STRIPE_SECRET_KEY,
  NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY,
  STRIPE_WEBHOOK_SECRET: process.env.STRIPE_WEBHOOK_SECRET,
});

if (!_env.success) {
  // eslint-disable-next-line no-console
  console.error('❌ Invalid environment variables:', _env.error.format());
  throw new Error('Invalid environment variables');
}

export const env = _env.data;
