import { NextResponse } from "next/server";

import { emailProvider } from "@/lib/email/_transport";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

/**
 * Liveness and readiness in one. Returns 200 when the app can reach the
 * database, 503 otherwise. Reports which optional integrations are
 * configured (never their values). Safe to expose: it leaks no data.
 */
export async function GET(): Promise<NextResponse> {
  const started = Date.now();
  let database: "ok" | "error" = "ok";
  let detail: string | undefined;
  try {
    const admin = createAdminClient();
    const { error } = await admin
      .from("events")
      .select("id", { count: "exact", head: true });
    if (error) {
      database = "error";
      detail = error.message;
    }
  } catch (err) {
    database = "error";
    detail = err instanceof Error ? err.message : "unknown";
  }

  const body = {
    status: database === "ok" ? "ok" : "degraded",
    database,
    detail,
    emailProvider: emailProvider(),
    integrations: {
      openai: Boolean(process.env.OPENAI_API_KEY),
      stripe: Boolean(process.env.STRIPE_SECRET_KEY),
      resend: Boolean(process.env.RESEND_API_KEY),
      smtp: Boolean(process.env.SMTP_USER && process.env.SMTP_PASSWORD),
      upstash: Boolean(process.env.UPSTASH_REDIS_REST_URL),
      cronSecret: Boolean(process.env.CRON_SECRET),
    },
    latencyMs: Date.now() - started,
    version: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? "local",
  };
  return NextResponse.json(body, { status: database === "ok" ? 200 : 503 });
}
