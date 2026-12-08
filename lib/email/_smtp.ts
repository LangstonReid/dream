/**
 * SMTP delivery through nodemailer, used when EMAIL_PROVIDER is "smtp".
 *
 * `_transport.ts` stays the only place the app sends mail. This file holds
 * what is specific to SMTP: one shared connection pool and the translation of
 * an SMTP failure into the status codes the retry and logging code already
 * understands.
 */

import nodemailer, { type Transporter } from "nodemailer";

import { smtpEnv } from "@/lib/constants/env";

let transporter: Transporter | undefined;

/** One pooled transporter for the whole process, never one per message. */
export function getSmtp(): Transporter {
  if (!transporter) {
    const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD } = smtpEnv();
    transporter = nodemailer.createTransport({
      host: SMTP_HOST,
      port: SMTP_PORT,
      // Port 465 is TLS from the first byte; 587 upgrades with STARTTLS.
      secure: SMTP_PORT === 465,
      auth: { user: SMTP_USER, pass: SMTP_PASSWORD },
      pool: true,
      maxConnections: 2,
    });
  }
  return transporter;
}

export interface SmtpFailure {
  /** Mapped to an HTTP-style status so `errorCodeFor` and logging can reuse it. */
  statusCode: number;
  message: string;
  /** Overrides the generic code when the reason is known, for example a daily limit. */
  errorCode?: string;
  /** False when a second try could only repeat the failure or send twice. */
  retryable: boolean;
}

interface SmtpError {
  code?: string;
  command?: string;
  response?: string;
  responseCode?: number;
  message?: string;
}

/**
 * Turns a nodemailer error into a failure the sender can act on.
 *
 * - 4xx replies mean "try again later": retried, logged as `rate_limited`.
 * - 5xx replies are refusals: not retried (SMTP defines 5xx as permanent, and
 *   a retry after a refusal can only repeat it). A Gmail daily limit (5.4.5) and
 *   an address the server refused (5.1.1 to 5.1.3) get their own codes.
 * - A failed login is not retried, because repeated bad logins lock the
 *   account.
 * - A lost connection during the message body is not retried: the server may
 *   already have the message, and SMTP has no way to recognise a repeat.
 * - Any other connection failure happened before the message was handed over
 *   and is retried.
 */
export function smtpFailure(err: unknown): SmtpFailure {
  const e = (err ?? {}) as SmtpError;
  const message = e.response ?? e.message ?? "Email send failed";

  if (e.code === "EAUTH") {
    return {
      statusCode: 401,
      message,
      errorCode: "auth_failed",
      retryable: false,
    };
  }
  if (typeof e.responseCode === "number") {
    if (e.responseCode >= 400 && e.responseCode < 500) {
      return { statusCode: 429, message, retryable: true };
    }
    const dailyLimit = /\b5\.4\.5\b/.test(message);
    // The address itself was refused: no such mailbox, bad domain, bad syntax
    // (5.1.1 to 5.1.3). SMTP has no bounce webhook, so this is the only signal
    // we get, and the caller records it as a bounce. Policy and spam refusals
    // (5.7.x) are not about the address and do not count.
    const badAddress = /\b5\.1\.[0-3]\b/.test(message);
    return {
      statusCode: 422,
      message,
      errorCode: dailyLimit
        ? "provider_daily_limit"
        : badAddress
          ? "address_rejected"
          : undefined,
      retryable: false,
    };
  }
  const duringBody = e.command === "DATA" || e.command === "DATA END";
  return {
    statusCode: 503,
    message,
    errorCode: "send_failed",
    retryable: !duringBody,
  };
}
