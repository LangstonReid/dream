import { Resend } from "resend";

const resend = new Resend(process.env.RESEND_API_KEY);

export const EMAIL_FROM = `Dream <${process.env.EMAIL_FROM}>`;

export interface SendResult {
  success: boolean;
  error?: string;
}

/**
 * Send an email via Resend's HTTP API.
 * Throws on failure so callers' try/catch blocks work correctly.
 */
export async function sendEmail(opts: {
  from: string;
  to: string;
  subject: string;
  html: string;
}): Promise<void> {
  const { error } = await resend.emails.send({
    from: opts.from,
    to: opts.to,
    subject: opts.subject,
    html: opts.html,
  });

  if (error) {
    throw new Error(error.message);
  }
}
