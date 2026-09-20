import { Resend } from "resend";

import { emailEnv } from "@/lib/constants/env";

export interface SendResult {
  success: boolean;
  error?: string;
  /** Provider message id, when the provider returned one. */
  messageId?: string;
}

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
   * run without a Resend key can still be walked end to end.
   */
  primaryUrl?: string;
  /**
   * One-click unsubscribe target. When set, the message carries
   * `List-Unsubscribe` and `List-Unsubscribe-Post` headers (RFC 8058) so
   * Gmail and Apple Mail show their own unsubscribe control.
   */
  unsubscribeUrl?: string;
  /** Free-form tags for Resend's dashboard and webhook payloads. */
  tags?: Record<string, string>;
}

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
 * Send one email through Resend. This is the only place the app talks to an
 * email provider.
 *
 * Returns rather than throws, so callers log the outcome to `email_log`
 * without a try/catch each. In development without a Resend key, the message
 * is written to the server log instead of being sent, which keeps local
 * onboarding runnable end to end.
 */
export async function sendEmail(opts: SendEmailOptions): Promise<SendResult> {
  const headers: Record<string, string> = {};
  if (opts.unsubscribeUrl) {
    headers["List-Unsubscribe"] = `<${opts.unsubscribeUrl}>`;
    headers["List-Unsubscribe-Post"] = "List-Unsubscribe=One-Click";
  }

  if (!process.env.RESEND_API_KEY && process.env.NODE_ENV !== "production") {
    console.log(
      `[email:dry-run] to=${opts.to} subject="${opts.subject}" from="${
        opts.from ?? dreamSender()
      }"${opts.primaryUrl ? ` link=${opts.primaryUrl}` : ""}${
        opts.unsubscribeUrl ? ` unsubscribe=${opts.unsubscribeUrl}` : ""
      }`,
    );
    return { success: true, messageId: `dry-run-${Date.now()}` };
  }

  try {
    const { data, error } = await getResend().emails.send({
      from: opts.from ?? dreamSender(),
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
    });
    if (error) return { success: false, error: error.message };
    return { success: true, messageId: data?.id };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Email send failed",
    };
  }
}
