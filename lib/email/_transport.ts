import { AsyncLocalStorage } from "node:async_hooks";

import { Resend } from "resend";

import { emailEnv } from "@/lib/constants/env";
import { getSmtp, smtpFailure } from "./_smtp";
import { createThrottle, retryDecision } from "./throttle";

export interface SendResult {
  success: boolean;
  error?: string;
  /** Provider message id, when the provider returned one. */
  messageId?: string;
  /** Tries made, including the first. Logged per message (FR-EML-4). */
  attempts?: number;
  /** Short machine-readable failure reason, for example `rate_limited`. */
  errorCode?: string;
}

/**
 * Sends made inside `runAsBulk` are paced to stay under the provider's rate
 * limit (FR-EML-2). Sign-in, password and other single sends are never in a
 * bulk run, so they are not held behind a queue of invites.
 */
interface BulkStore {
  wait: () => Promise<void>;
  /** Per-run scratch space, for example the daily cap counter. */
  state: Map<string, unknown>;
}

/**
 * Kept on globalThis so every copy of this module sees the same context.
 * Next can load a module once per bundle layer and again after a hot reload,
 * and a context created in one copy would be invisible to `sendEmail` in
 * another, which silently turns pacing off.
 */
const shared = globalThis as typeof globalThis & {
  __dreamBulkContext?: AsyncLocalStorage<BulkStore>;
  __dreamBulkThrottle?: ReturnType<typeof createThrottle>;
};
if (!shared.__dreamBulkContext) {
  shared.__dreamBulkContext = new AsyncLocalStorage<BulkStore>();
}
const bulkContext: AsyncLocalStorage<BulkStore> = shared.__dreamBulkContext;

/** Sends per second. Default 2 (Resend's limit); change it with EMAIL_SENDS_PER_SECOND. */
function sendsPerSecond(): number {
  const n = Number(process.env.EMAIL_SENDS_PER_SECOND);
  return Number.isFinite(n) && n > 0 ? n : 2;
}

export function runAsBulk<T>(fn: () => Promise<T>): Promise<T> {
  if (!shared.__dreamBulkThrottle) {
    shared.__dreamBulkThrottle = createThrottle({
      perSecond: sendsPerSecond(),
    });
  }
  const throttle = shared.__dreamBulkThrottle;
  return bulkContext.run({ wait: throttle.wait, state: new Map() }, fn);
}

/** Scratch space for the current bulk run, or undefined outside one. */
export function bulkRunState(): Map<string, unknown> | undefined {
  return bulkContext.getStore()?.state;
}

function errorCodeFor(statusCode: number | null | undefined): string {
  if (statusCode === 429) return "rate_limited";
  if (typeof statusCode === "number" && statusCode >= 500)
    return "provider_error";
  if (typeof statusCode === "number") return "rejected";
  return "send_failed";
}

/** Set on the bulk run once the provider's daily limit is hit. */
const PROVIDER_LIMIT_KEY = "providerDailyLimit";

const pause = (ms: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms));

export interface SendEmailOptions {
  to: string;
  subject: string;
  html: string;
  /**
   * Full From header, e.g. `Priya Shah via Dream <hello@dream.inc>`.
   * Build it with `organizerSender()` or `dreamSender()`. Defaults to Dream.
   * The address part must be on the verified sending domain; only the display
   * name changes per event.
   */
  from?: string;
  replyTo?: string;
  /**
   * The link the message exists to deliver (invite, sign-in, password).
   * Never sent to the provider; it is printed in the dry-run log so a local
   * run without email credentials can still be walked end to end.
   */
  primaryUrl?: string;
  /**
   * One-click unsubscribe target. When set, the message carries
   * `List-Unsubscribe` and `List-Unsubscribe-Post` headers (RFC 8058) so
   * Gmail and Apple Mail show their own unsubscribe control.
   */
  unsubscribeUrl?: string;
  /** Free-form tags for Resend's dashboard and webhook payloads. Ignored over SMTP. */
  tags?: Record<string, string>;
}

/** Where mail goes out: Resend by default, or an SMTP mailbox when EMAIL_PROVIDER is "smtp". */
export function emailProvider(): "resend" | "smtp" {
  return process.env.EMAIL_PROVIDER === "smtp" ? "smtp" : "resend";
}

function providerConfigured(): boolean {
  return emailProvider() === "smtp"
    ? Boolean(process.env.SMTP_USER && process.env.SMTP_PASSWORD)
    : Boolean(process.env.RESEND_API_KEY);
}

type Delivery =
  | { ok: true; messageId?: string }
  | {
      ok: false;
      statusCode?: number | null;
      message: string;
      errorCode?: string;
      retryable: boolean;
    };

let client: Resend | undefined;

function getResend(): Resend {
  if (!client) client = new Resend(emailEnv().RESEND_API_KEY);
  return client;
}

/** Plain sending address, e.g. `hello@dream.inc`. */
export function fromAddress(): string {
  const raw =
    process.env.EMAIL_FROM ?? process.env.RESEND_FROM ?? "hello@dream.inc";
  // Accept "Name <addr>" from legacy config and keep only the address.
  const m = raw.match(/<([^>]+)>/);
  return (m?.[1] ?? raw).trim();
}

/** `Dream <hello@dream.inc>`. Used by sign-in and account emails. */
export function dreamSender(): string {
  const name = process.env.EMAIL_FROM_NAME ?? "Dream";
  return `${sanitizeDisplayName(name)} <${fromAddress()}>`;
}

/** `Dream for Pool Party 2026 <hello@dream.inc>`. Post-join lifecycle emails. */
export function eventSender(eventName: string): string {
  return `${sanitizeDisplayName(`Dream for ${eventName}`)} <${fromAddress()}>`;
}

/**
 * `Priya Shah via Dream <hello@dream.inc>`. Invite and onboarding emails,
 * which attendees should read as coming from the organizer they know.
 */
export function organizerSender(senderName: string): string {
  return `${sanitizeDisplayName(`${senderName} via Dream`)} <${fromAddress()}>`;
}

/**
 * Header display names cannot contain quotes, angle brackets, or line breaks,
 * or a crafted organizer name could inject a second address.
 */
export function sanitizeDisplayName(name: string): string {
  const clean = name
    .replace(/[\r\n"<>,;:\\]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
  return clean || "Dream";
}

/** Legacy constant. Prefer `dreamSender()`, which reads env at call time. */
export const EMAIL_FROM = dreamSender();

/**
 * Send one email through the configured provider. This is the only place the
 * app talks to an email provider.
 *
 * Returns rather than throws, so callers log the outcome to `email_log`
 * without a try/catch each. In development without email credentials, the
 * message is written to the server log instead of being sent, which keeps
 * local onboarding runnable end to end.
 */
export async function sendEmail(opts: SendEmailOptions): Promise<SendResult> {
  const headers: Record<string, string> = {};
  if (opts.unsubscribeUrl) {
    headers["List-Unsubscribe"] = `<${opts.unsubscribeUrl}>`;
    headers["List-Unsubscribe-Post"] = "List-Unsubscribe=One-Click";
  }

  if (!providerConfigured() && process.env.NODE_ENV !== "production") {
    console.log(
      `[email:dry-run] to=${opts.to} subject="${opts.subject}" from="${
        opts.from ?? dreamSender()
      }"${opts.primaryUrl ? ` link=${opts.primaryUrl}` : ""}${
        opts.unsubscribeUrl ? ` unsubscribe=${opts.unsubscribeUrl}` : ""
      }`,
    );
    return { success: true, messageId: `dry-run-${Date.now()}` };
  }

  const from = opts.from ?? dreamSender();

  const deliverResend = async (idempotencyKey: string): Promise<Delivery> => {
    try {
      const { data, error } = await getResend().emails.send(
        {
          from,
          to: opts.to,
          subject: opts.subject,
          html: opts.html,
          replyTo: opts.replyTo,
          headers: Object.keys(headers).length ? headers : undefined,
          tags: opts.tags
            ? Object.entries(opts.tags).map(([name, value]) => ({
                name,
                value: value.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 256),
              }))
            : undefined,
        },
        { idempotencyKey },
      );
      if (!error) return { ok: true, messageId: data?.id };
      return {
        ok: false,
        statusCode: error.statusCode,
        message: error.message,
        retryable: true,
      };
    } catch (err) {
      return {
        ok: false,
        message: err instanceof Error ? err.message : "Email send failed",
        retryable: true,
      };
    }
  };

  const deliverSmtp = async (): Promise<Delivery> => {
    try {
      const info = await getSmtp().sendMail({
        from,
        to: opts.to,
        subject: opts.subject,
        html: opts.html,
        replyTo: opts.replyTo,
        headers,
      });
      return { ok: true, messageId: info.messageId };
    } catch (err) {
      return { ok: false, ...smtpFailure(err) };
    }
  };

  const bulk = bulkContext.getStore();
  // One key for every try of this message. If Resend took the email but the
  // answer was lost, the retry is recognised and not sent a second time. SMTP
  // has no equivalent, so `smtpFailure` refuses to retry when that could
  // send twice.
  const idempotencyKey = crypto.randomUUID();
  let attempt = 0;
  for (;;) {
    // Once the provider says the day's limit is reached, the rest of this bulk
    // run cannot go out. Say so for each message at once, instead of trying
    // each one and failing it the same way.
    if (bulk?.state.get(PROVIDER_LIMIT_KEY)) {
      return {
        success: false,
        error: "The mail provider's daily sending limit was reached.",
        errorCode: "provider_daily_limit",
        attempts: attempt,
      };
    }
    attempt += 1;
    // Every try, including a retry, takes its own place in the pacing.
    if (bulk) await bulk.wait();

    const result =
      emailProvider() === "smtp"
        ? await deliverSmtp()
        : await deliverResend(idempotencyKey);
    if (result.ok)
      return { success: true, messageId: result.messageId, attempts: attempt };

    const next = result.retryable
      ? retryDecision({ attempt, statusCode: result.statusCode })
      : { retry: false, delayMs: 0 };
    if (!next.retry) {
      if (result.errorCode === "provider_daily_limit" && bulk)
        bulk.state.set(PROVIDER_LIMIT_KEY, true);
      return {
        success: false,
        error: result.message,
        errorCode: result.errorCode ?? errorCodeFor(result.statusCode),
        attempts: attempt,
      };
    }
    await pause(next.delayMs);
  }
}
