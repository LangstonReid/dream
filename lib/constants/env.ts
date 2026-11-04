import { z } from "zod";

/**
 * Environment configuration, split by concern.
 *
 * Each group validates lazily on first access, so a missing OpenAI key cannot
 * take down the Stripe webhook and a missing Stripe key cannot break a page
 * that only reads from Supabase. Import the group you need:
 *
 *   import { appEnv, supabaseEnv, openaiEnv, stripeEnv, emailEnv, cronEnv } from "@/lib/constants/env";
 *
 * `env` is kept as a compatibility alias for the public + Supabase group,
 * which is what most existing call sites used.
 */

/** "Dream <hello@dream.inc>" or "hello@dream.inc" both give the address. */
function plainAddress(value: string | undefined): string | undefined {
  if (!value) return undefined;
  const m = value.match(/<([^>]+)>/);
  return (m?.[1] ?? value).trim();
}

function lazy<T>(
  name: string,
  schema: z.ZodType<T>,
  read: () => unknown,
): () => T {
  let cached: T | undefined;
  return () => {
    if (cached !== undefined) return cached;
    const parsed = schema.safeParse(read());
    if (!parsed.success) {
      const issues = parsed.error.issues
        .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
        .join("; ");
      throw new Error(`Invalid ${name} environment: ${issues}`);
    }
    cached = parsed.data;
    return cached;
  };
}

const appSchema = z.object({
  NEXT_PUBLIC_APP_NAME: z.string().min(1).default("Dream"),
  NEXT_PUBLIC_APP_URL: z.string().url().default("http://localhost:3000"),
  NEXT_PUBLIC_API_URL: z.string().url().default("http://localhost:3000/api"),
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
});

const supabasePublicSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.string().url("Supabase URL is required"),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY: z
    .string()
    .min(1, "Supabase publishable key is required"),
});

const supabaseServerSchema = z.object({
  SUPABASE_SECRET_KEY: z.string().min(1, "Supabase secret key is required"),
});

const openaiSchema = z.object({
  OPENAI_API_KEY: z.string().min(1, "OpenAI API key is required"),
});

const stripeSchema = z.object({
  STRIPE_SECRET_KEY: z.string().min(1, "Stripe secret key is required"),
  NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: z
    .string()
    .min(1, "Stripe publishable key is required"),
  STRIPE_WEBHOOK_SECRET: z.string().min(1, "Stripe webhook secret is required"),
});

const emailSchema = z.object({
  RESEND_API_KEY: z.string().min(1, "Resend API key is required"),
  /** Signing secret of the Resend webhook endpoint (starts with whsec_). */
  RESEND_WEBHOOK_SECRET: z.string().min(1).optional(),
  EMAIL_FROM: z
    .string()
    .email("EMAIL_FROM must be a plain address")
    .default("hello@dream.inc"),
  EMAIL_FROM_NAME: z.string().min(1).default("Dream"),
});

/** Used only when EMAIL_PROVIDER is "smtp" (a mailbox such as Google Workspace). */
const smtpSchema = z.object({
  SMTP_HOST: z.string().min(1).default("smtp.gmail.com"),
  SMTP_PORT: z.coerce.number().int().positive().default(465),
  SMTP_USER: z.string().min(1, "SMTP user is required"),
  SMTP_PASSWORD: z.string().min(1, "SMTP password is required"),
});

const cronSchema = z.object({
  CRON_SECRET: z.string().min(1, "CRON_SECRET is required in production"),
});

export const appEnv = lazy("app", appSchema, () => ({
  NEXT_PUBLIC_APP_NAME: process.env.NEXT_PUBLIC_APP_NAME,
  NEXT_PUBLIC_APP_URL:
    process.env.NEXT_PUBLIC_APP_URL ?? process.env.APP_BASE_URL,
  NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL,
  NODE_ENV: process.env.NODE_ENV,
}));

export const supabaseEnv = lazy("supabase", supabasePublicSchema, () => ({
  NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
  // Legacy name from the first .env files: NEXT_PUBLIC_SUPABASE_ANON_KEY.
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY:
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
}));

export const supabaseServerEnv = lazy(
  "supabase (server)",
  supabaseServerSchema,
  // Legacy name: SUPABASE_SERVICE_ROLE_KEY.
  () => ({
    SUPABASE_SECRET_KEY:
      process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY,
  }),
);

export const openaiEnv = lazy("openai", openaiSchema, () => ({
  OPENAI_API_KEY: process.env.OPENAI_API_KEY,
}));

export const stripeEnv = lazy("stripe", stripeSchema, () => ({
  STRIPE_SECRET_KEY: process.env.STRIPE_SECRET_KEY,
  NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY:
    process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY,
  STRIPE_WEBHOOK_SECRET: process.env.STRIPE_WEBHOOK_SECRET,
}));

export const emailEnv = lazy("email", emailSchema, () => ({
  RESEND_API_KEY: process.env.RESEND_API_KEY,
  RESEND_WEBHOOK_SECRET: process.env.RESEND_WEBHOOK_SECRET,
  EMAIL_FROM: plainAddress(process.env.EMAIL_FROM ?? process.env.RESEND_FROM),
  EMAIL_FROM_NAME: process.env.EMAIL_FROM_NAME,
}));

export const smtpEnv = lazy("smtp", smtpSchema, () => ({
  SMTP_HOST: process.env.SMTP_HOST || undefined,
  SMTP_PORT: process.env.SMTP_PORT || undefined,
  SMTP_USER: process.env.SMTP_USER,
  SMTP_PASSWORD: process.env.SMTP_PASSWORD,
}));

export const cronEnv = lazy("cron", cronSchema, () => ({
  CRON_SECRET: process.env.CRON_SECRET,
}));

/**
 * Compatibility alias. Existing imports of `env.NEXT_PUBLIC_*` keep working.
 * New code should import the specific group instead.
 */
export const env = new Proxy(
  {} as ReturnType<typeof appSchema.parse> &
    ReturnType<typeof supabasePublicSchema.parse> &
    ReturnType<typeof stripeSchema.parse> &
    ReturnType<typeof openaiSchema.parse>,
  {
    get(_target, key: string) {
      if (key in appSchema.shape)
        return appEnv()[key as keyof ReturnType<typeof appEnv>];
      if (key in supabasePublicSchema.shape)
        return supabaseEnv()[key as keyof ReturnType<typeof supabaseEnv>];
      if (key in stripeSchema.shape)
        return stripeEnv()[key as keyof ReturnType<typeof stripeEnv>];
      if (key in openaiSchema.shape)
        return openaiEnv()[key as keyof ReturnType<typeof openaiEnv>];
      return undefined;
    },
  },
);
