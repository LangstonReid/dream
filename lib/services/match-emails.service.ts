import type { SupabaseClient } from "@supabase/supabase-js";
import { emailSendLimits } from "@/lib/copy/email";
import type { SendResult } from "@/lib/email/_transport";
import { reserveDailySlot } from "@/lib/email/bulk-cap";
import { CAP_REACHED_CODE } from "@/lib/email/daily-cap";
import { markAddressBounced } from "@/lib/email/suppress-address";
import {
  type EmailType,
  LIFECYCLE_EMAIL_TYPES,
  type MatchEmailType,
  SENT_STATUSES,
} from "@/types/entities";
import { emailLogService } from "./email-log.service";
import {
  combineEmailSendResult,
  shouldSkipDuplicateSend,
} from "./email-send-result";

// Re-export the canonical type so existing call sites that imported
// MatchEmailType from this module keep working unchanged.
export type { EmailType, MatchEmailType };

/**
 * Reminder window, how long after a `notified` transition before the system
 * sends a reminder email. Configurable via env var, defaults to 3 days.
 */
export const REMINDER_WINDOW_DAYS = Number(
  process.env.MATCH_REMINDER_DAYS ?? 3,
);
export const REMINDER_WINDOW_MS = REMINDER_WINDOW_DAYS * 24 * 60 * 60 * 1000;

interface OrchestrateOptions {
  /**
   * Either userId (organizer / super_admin / cron) OR attendeeId (token-authed
   * recipient with no auth.users row). At least one must be provided.
   */
  userId?: string;
  attendeeId?: string;
  /**
   * Match this email belongs to. Required for match-lifecycle types so the
   * dedup primitive can find prior successful sends. Omit for invite/dashboard
   * emails, those have no match context and are intentionally re-sendable.
   */
  matchId?: string;
  /** Event the email is about. Recorded on the log row (FR-EML-4). */
  eventId?: string;
  /** Recipient address. Recorded on the log row (FR-EML-4). */
  to?: string;
  emailType: EmailType;
  /**
   * Explicit resend flows enforce their own rate limit and must be allowed to
   * send after an older successful log entry.
   */
  allowResend?: boolean;
  /**
   * Send function that performs the actual mail delivery. Receives no args, * the caller closes over the recipient/template data. Returns a SendResult.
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
  /** True when the recipient opted out or their address bounced. */
  skippedSuppressed?: boolean;
}

/**
 * Emails whose job is to prove an address or let its owner back in. They are
 * the one thing an unverified attendee is sent, so they are never held back
 * for being unverified.
 */
const ADDRESS_PROOF_EMAIL_TYPES: ReadonlySet<EmailType> = new Set<EmailType>([
  "account_signin",
  "account_setpassword",
  "account_reset",
  "account_noaccount",
  "account_welcome",
]);

interface SuppressionFlags {
  email_opt_out_at: string | null;
  email_bounced_at: string | null;
  email_verified: boolean;
}

/**
 * Lifecycle emails respect the attendee's opt-out; every email respects a
 * hard bounce. Sign-in and invite emails are never blocked by opt-out because
 * the attendee asked for them. A typed address nobody has proved is not ours
 * to write to, except with the link that lets them prove it.
 */
export function isSuppressedFor(
  flags: SuppressionFlags,
  emailType: EmailType,
): boolean {
  if (flags.email_bounced_at) return true;
  if (!flags.email_verified && !ADDRESS_PROOF_EMAIL_TYPES.has(emailType)) {
    return true;
  }
  return LIFECYCLE_EMAIL_TYPES.has(emailType) && !!flags.email_opt_out_at;
}

async function isSuppressed(
  supabase: SupabaseClient,
  attendeeId: string,
  emailType: EmailType,
): Promise<boolean> {
  const { data } = await supabase
    .from("event_attendees")
    .select("email_opt_out_at, email_bounced_at, email_verified")
    .eq("id", attendeeId)
    .maybeSingle<SuppressionFlags>();
  if (!data) return false;
  return isSuppressedFor(data, emailType);
}

/**
 * Has there ever been a successful send for this (matchId, emailType) pair?
 * This is the dedup primitive, failed attempts do NOT count.
 */
export async function hasSuccessfulSend(
  supabase: SupabaseClient,
  matchId: string,
  emailType: EmailType,
): Promise<{ data: boolean; error: string | null }> {
  const { data, error } = await supabase
    .from("email_log")
    .select("id")
    .eq("match_id", matchId)
    .eq("email_type", emailType)
    .in("status", SENT_STATUSES)
    .limit(1);
  if (error) return { data: false, error: error.message };
  return { data: (data?.length ?? 0) > 0, error: null };
}

/**
 * Per-recipient dedup. Used when both sides of a match get the same emailType
 * (e.g. post_event_followup) but each side should only ever receive one.
 */
export async function hasSuccessfulSendForAttendee(
  supabase: SupabaseClient,
  matchId: string,
  attendeeId: string,
  emailType: EmailType,
): Promise<boolean> {
  const { data } = await supabase
    .from("email_log")
    .select("id")
    .eq("match_id", matchId)
    .eq("attendee_id", attendeeId)
    .eq("email_type", emailType)
    .in("status", SENT_STATUSES)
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
    .from("email_log")
    .select("email_type, status, sent_at")
    .eq("match_id", matchId)
    .order("sent_at", { ascending: false })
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
  emailType: EmailType,
): Promise<{ status: string; sentAt: string } | null> {
  const { data } = await supabase
    .from("email_log")
    .select("status, sent_at")
    .eq("match_id", matchId)
    .eq("email_type", emailType)
    .order("sent_at", { ascending: false })
    .limit(1)
    .maybeSingle<{ status: string; sent_at: string }>();
  if (!data) return null;
  return { status: data.status, sentAt: data.sent_at };
}

/**
 * Generic send-and-log helper.
 *
 * - When `matchId` is provided, performs a dedup check first: a prior
 *   `status='sent'` row for this (matchId, emailType) pair short-circuits the
 *   send and returns `skippedDuplicate: true`.
 * - Runs the send (catching exceptions), and writes one row to `email_log`
 *   with `status='sent' | 'failed'`. Never throws, failures are persisted so
 *   the admin UI can surface them and offer a manual resend.
 * - The actor is recorded via `userId` or `attendeeId` (or both).
 *
 * `orchestrateMatchEmail` is kept as an alias for backwards compatibility with
 * the original match-only signature.
 */
export async function orchestrateEmailSend(
  supabase: SupabaseClient,
  opts: OrchestrateOptions,
): Promise<OrchestrateResult> {
  // Dedup is only meaningful for emails attached to a match.
  if (opts.matchId) {
    const priorSend = await hasSuccessfulSend(
      supabase,
      opts.matchId,
      opts.emailType,
    );
    if (priorSend.error) {
      return {
        attempted: false,
        success: false,
        error:
          "Could not verify whether this email was already sent. Please try again later.",
        skippedDuplicate: false,
      };
    }
    if (shouldSkipDuplicateSend(priorSend.data, opts.allowResend === true)) {
      return {
        attempted: false,
        success: true,
        skippedDuplicate: true,
      };
    }
  }

  if (
    opts.attendeeId &&
    (await isSuppressed(supabase, opts.attendeeId, opts.emailType))
  ) {
    await emailLogService.logEmail(supabase, {
      userId: opts.userId,
      attendeeId: opts.attendeeId,
      matchId: opts.matchId,
      emailType: opts.emailType,
      status: "suppressed",
    });
    return {
      attempted: false,
      success: true,
      skippedDuplicate: false,
      skippedSuppressed: true,
    };
  }

  // Bulk sends stop at the daily cap and say so in the log, so a send that did
  // not go out is never silent. Single sends (sign-in, replies) are not held.
  if (!(await reserveDailySlot())) {
    await emailLogService.logEmail(supabase, {
      userId: opts.userId,
      attendeeId: opts.attendeeId,
      matchId: opts.matchId,
      eventId: opts.eventId,
      toEmail: opts.to,
      emailType: opts.emailType,
      status: "failed",
      error: emailSendLimits.capReached,
      errorCode: CAP_REACHED_CODE,
      attempts: 0,
    });
    return {
      attempted: false,
      success: false,
      error: emailSendLimits.capReached,
      skippedDuplicate: false,
    };
  }

  let result: SendResult;
  try {
    result = await opts.send();
  } catch (err) {
    result = {
      success: false,
      error: err instanceof Error ? err.message : "Unknown send failure",
    };
  }

  const logResult = await emailLogService.logEmail(supabase, {
    userId: opts.userId,
    attendeeId: opts.attendeeId,
    matchId: opts.matchId,
    eventId: opts.eventId,
    toEmail: opts.to,
    emailType: opts.emailType,
    status: result.success ? "sent" : "failed",
    providerMessageId: result.messageId ?? null,
    error: result.success ? null : (result.error ?? null),
    errorCode: result.success ? null : (result.errorCode ?? "send_failed"),
    attempts: result.attempts ?? null,
  });
  const finalResult = combineEmailSendResult(result, logResult.error);

  // Over SMTP there is no bounce webhook. A server that refuses the address
  // outright is our only signal, so it counts as a hard bounce.
  if (result.errorCode === "address_rejected" && opts.to) {
    try {
      await markAddressBounced(supabase, opts.to);
    } catch (err) {
      console.error("Could not record a refused address:", err);
    }
  }

  return {
    attempted: true,
    success: finalResult.success,
    error: finalResult.error,
    skippedDuplicate: false,
  };
}

/**
 * Backwards-compatible alias for the original signature. Match-lifecycle call
 * sites can keep importing `orchestrateMatchEmail` unchanged.
 */
export const orchestrateMatchEmail = orchestrateEmailSend;
