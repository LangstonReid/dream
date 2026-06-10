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
  console.log(`[email] Sending "${opts.subject}" to ${opts.to}…`);

  const { data, error } = await resend.emails.send({
    from: opts.from,
    to: opts.to,
    subject: opts.subject,
    html: opts.html,
  });

  if (error) {
    console.error(`[email] FAILED "${opts.subject}" to ${opts.to}:`, error);
    throw new Error(error.message);
  }

  console.log(
    `[email] OK "${opts.subject}" to ${opts.to} — id=${data?.id}`,
  );
}
