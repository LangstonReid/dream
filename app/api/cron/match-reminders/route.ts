import { type NextRequest, NextResponse } from "next/server";
import { sendMatchReminderPair } from "@/lib/email/match-reminder-orchestrator";
import {
  orchestrateMatchEmail,
  REMINDER_WINDOW_DAYS,
  REMINDER_WINDOW_MS,
} from "@/lib/services/match-emails.service";
import { createAdminClient } from "@/lib/supabase/admin";
import type { DbMatch } from "@/types/database";
import { toMatch } from "@/types/entities";

/**
 * Cron route — sends one-time reminder emails for any match that has been in
 * `notified` state for at least REMINDER_WINDOW_DAYS without a response.
 *
 * Authenticate by setting a `CRON_SECRET` env var and calling with:
 *   Authorization: Bearer <secret>
 *
 * Schedule via Vercel Cron (vercel.json) or any other scheduler. The
 * orchestrator dedupes per (matchId, 'reminder'), so a match will receive at
 * most one reminder for its lifetime even if this route is called repeatedly.
 */
async function handler(request: NextRequest): Promise<NextResponse> {
  // ── Auth ──────────────────────────────────────────────────────────────────
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = request.headers.get("authorization");
  if (cronSecret) {
    if (authHeader !== `Bearer ${cronSecret}`) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 },
      );
    }
  } else {
    // Without a configured secret, refuse to run in production. Local dev can
    // omit CRON_SECRET to test, but only if NODE_ENV !== 'production'.
    if (process.env.NODE_ENV === "production") {
      return NextResponse.json(
        {
          success: false,
          message:
            "CRON_SECRET is not configured. Refusing to run in production.",
        },
        { status: 500 },
      );
    }
  }

  const admin = createAdminClient();

  // ── Find candidate matches ────────────────────────────────────────────────
  const cutoff = new Date(Date.now() - REMINDER_WINDOW_MS).toISOString();
  const { data: rows, error } = await admin
    .from("matches")
    .select("*")
    .eq("status", "notified")
    .lte("notified_at", cutoff)
    .returns<DbMatch[]>();

  if (error) {
    return NextResponse.json(
      { success: false, message: error.message },
      { status: 500 },
    );
  }

  const candidates = (rows ?? []).map(toMatch);

  let attempted = 0;
  let sent = 0;
  let skipped = 0;
  let failed = 0;

  for (const match of candidates) {
    const { data: event } = await admin
      .from("events")
      .select("id, name, organizer_id, logo_url, accent_color")
      .eq("id", match.eventId)
      .single<{
        id: string;
        name: string;
        organizer_id: string;
        logo_url: string | null;
        accent_color: string | null;
      }>();

    if (!event) {
      skipped++;
      continue;
    }

    const { data: organizerProfile } = await admin
      .from("users_profiles")
      .select("name, email")
      .eq("id", event.organizer_id)
      .single<{ name: string | null; email: string }>();

    const organizerName =
      organizerProfile?.name ?? organizerProfile?.email ?? "The Organizer";

    const result = await orchestrateMatchEmail(admin, {
      userId: event.organizer_id,
      matchId: match.id,
      emailType: "reminder",
      send: () =>
        sendMatchReminderPair(
          admin,
          match,
          {
            id: event.id,
            name: event.name,
            logoUrl: event.logo_url,
            accentColor: event.accent_color,
          },
          organizerName,
        ),
    });

    if (!result.attempted) {
      skipped++; // dedup hit — already reminded
    } else {
      attempted++;
      if (result.success) sent++;
      else failed++;
    }
  }

  return NextResponse.json({
    success: true,
    summary: {
      candidates: candidates.length,
      attempted,
      sent,
      skipped,
      failed,
      reminderWindowDays: REMINDER_WINDOW_DAYS,
    },
  });
}

export const GET = handler;
export const POST = handler;
