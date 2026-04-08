import type { SupabaseClient } from '@supabase/supabase-js';

import { emailLogService } from './email-log.service';

/**
 * Match-email lifecycle types. The email_log table stores these as text — keep
 * this union as the single source of truth and never pass arbitrary strings.
 */
export type MatchEmailType =
  | 'match_notification'
  | 'contact_reveal'
  | 'celebratory'
  | 'reminder';

/**
 * Reminder window — how long after a `notified` transition before the system
 * sends a reminder email. Configurable via env var, defaults to 3 days.
 */
export const REMINDER_WINDOW_DAYS = Number(
  process.env.MATCH_REMINDER_DAYS ?? 3,
);
export const REMINDER_WINDOW_MS = REMINDER_WINDOW_DAYS * 24 * 60 * 60 * 1000;

interface SendResult {
  success: boolean;
  error?: string;
}

interface OrchestrateOptions {
  /**
   * The auth.users id to attribute this log row to. For organizer-initiated
   * sends this is the organizer; for system/cron sends this is the event
   * organizer (we never send unattributed mail).
   */
  userId: string;
  matchId: string;
  emailType: MatchEmailType;
  /**
   * Send function that performs the actual mail delivery. Receives no args —
   * the caller closes over the recipient/template data. Returns a SendResult.
   */
  send: () => Promise<SendResult>;
}

interface OrchestrateResult {
  /** True if the send was actually performed (not skipped via dedup). */
  attempted: boolean;
  /** True if the send (or the existing dedup hit) is in a successful state. */
  success: boolean;
  /** Error message from a failed send attempt, if any. */
  error?: string;
  /** True when an existing successful log row blocked a fresh send. */
  skippedDuplicate: boolean;
}

/**
 * Has there ever been a successful send for this (matchId, emailType) pair?
 * This is the dedup primitive — failed attempts do NOT count.
 */
export async function hasSuccessfulSend(
  supabase: SupabaseClient,
  matchId: string,
  emailType: MatchEmailType,
): Promise<boolean> {
  const { data } = await supabase
    .from('email_log')
    .select('id')
    .eq('match_id', matchId)
    .eq('email_type', emailType)
    .eq('status', 'sent')
    .limit(1);
  return (data?.length ?? 0) > 0;
}

/**
 * Latest log entry for a match's most recent email of any type. Used by the
 * admin matches API to surface a status badge per row.
 */
export async function getLatestEmailLogForMatch(
  supabase: SupabaseClient,
  matchId: string,
): Promise<{
  emailType: string;
  status: string;
  sentAt: string;
} | null> {
  const { data } = await supabase
    .from('email_log')
    .select('email_type, status, sent_at')
    .eq('match_id', matchId)
    .order('sent_at', { ascending: false })
    .limit(1)
    .maybeSingle<{
      email_type: string;
      status: string;
      sent_at: string;
    }>();
  if (!data) return null;
  return {
    emailType: data.email_type,
    status: data.status,
    sentAt: data.sent_at,
  };
}

/**
 * Latest log entry for a specific (matchId, emailType). Used by the resend
 * endpoint to confirm the previous attempt was actually a failure.
 */
export async function getLatestEmailLogByType(
  supabase: SupabaseClient,
  matchId: string,
  emailType: MatchEmailType,
): Promise<{ status: string; sentAt: string } | null> {
  const { data } = await supabase
    .from('email_log')
    .select('status, sent_at')
    .eq('match_id', matchId)
    .eq('email_type', emailType)
    .order('sent_at', { ascending: false })
    .limit(1)
    .maybeSingle<{ status: string; sent_at: string }>();
  if (!data) return null;
  return { status: data.status, sentAt: data.sent_at };
}

/**
 * Send-and-log helper. Performs the dedup check, runs the send, and writes a
 * row to email_log with the appropriate status. Never throws — failures are
 * always returned in the result and persisted to email_log so the admin UI can
 * surface them and offer a manual resend.
 */
export async function orchestrateMatchEmail(
  supabase: SupabaseClient,
  opts: OrchestrateOptions,
): Promise<OrchestrateResult> {
  // Dedup: a successful send for this (match, type) means we never send again.
  if (await hasSuccessfulSend(supabase, opts.matchId, opts.emailType)) {
    return {
      attempted: false,
      success: true,
      skippedDuplicate: true,
    };
  }

  let result: SendResult;
  try {
    result = await opts.send();
  } catch (err) {
    result = {
      success: false,
      error: err instanceof Error ? err.message : 'Unknown send failure',
    };
  }

  await emailLogService.logEmail(supabase, {
    userId: opts.userId,
    matchId: opts.matchId,
    emailType: opts.emailType,
    status: result.success ? 'sent' : 'failed',
  });

  return {
    attempted: true,
    success: result.success,
    error: result.error,
    skippedDuplicate: false,
  };
}
