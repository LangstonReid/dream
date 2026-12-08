import { DREAM_ORANGE } from "./_brand";
import { ctaButton, escapeHtml, renderShell } from "./_layout";
import { dreamSender, type SendResult, sendEmail } from "./_transport";

interface SendPasswordResetArgs {
  to: string;
  firstName: string;
  /** The full reset URL (Supabase recovery action link or custom flow). */
  resetUrl: string;
}

/**
 * Email 06, Password reset. Ultra-minimal Dream-wordmark layout.
 */
export async function sendPasswordResetEmail(
  args: SendPasswordResetArgs,
): Promise<SendResult> {
  const body = `
    <p style="margin:0 0 20px;">Hey ${escapeHtml(args.firstName)},</p>

    <p style="margin:0 0 8px;">
      Tap below to reset your password. This link expires in 30 minutes.
    </p>

    ${ctaButton("Reset Password", args.resetUrl, DREAM_ORANGE)}

    <p style="margin:24px 0 8px;color:#555;">
      If you didn't request this, ignore this email. Nothing has changed.......
    </p>

    <p style="margin:24px 0 0;">Thank you.</p>
  `;

  const html = renderShell({
    body,
    logoUrl: null,
    accentColor: DREAM_ORANGE,
    minimal: true,
    preheader: `Reset your Dream password. This link expires in 30 minutes.`,
  });

  try {
    const sent = await sendEmail({
      from: dreamSender(),
      to: args.to,
      subject: `Reset your Dream password.`,
      html,
    });
    return sent;
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Unknown error",
    };
  }
}
