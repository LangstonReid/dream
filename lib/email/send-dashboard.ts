import { APP_URL, resolveBrand } from "./_brand";
import { ctaButton, escapeHtml, renderShell } from "./_layout";
import { organizerSender, type SendResult, sendEmail } from "./_transport";

interface SendWelcomeArgs {
  /**
   * From display name. Attendees see "{senderName} via Dream". Defaults to
   * organizerName. Comes from events.sender_name when the organizer set one.
   */
  senderName?: string | null;
  /** Reply-To address, normally the organizer's own email. */
  replyTo?: string | null;
  to: string;
  firstName: string;
  eventName: string;
  eventId: string;
  token: string;
  organizerName: string;
  organizerLogoUrl: string | null;
  organizerAccentColor: string | null;
  /** When true, acknowledges a returning Dream user (pre-populated profile). */
  isReturning?: boolean;
}

/**
 * Email 03, Welcome, You're In! Sent immediately after onboarding completion.
 * Replaces the older "Dashboard Ready" email; keeps the same exported name so
 * existing callers and email_log type ('dashboard_ready') stay intact.
 */
export async function sendDashboardEmail(
  args: SendWelcomeArgs,
): Promise<SendResult> {
  const brand = resolveBrand({
    logoUrl: args.organizerLogoUrl,
    accentColor: args.organizerAccentColor,
    organizerName: args.organizerName,
  });

  const dashboardUrl = `${APP_URL}/event/${args.eventId}/dashboard?token=${args.token}`;

  const body = `
    <p style="margin:0 0 20px;">Hey ${escapeHtml(args.firstName)},</p>

    <p style="margin:0 0 20px;">
      You're officially part of ${escapeHtml(args.eventName)}'s exclusive dream network!
    </p>

    <p style="margin:0 0 20px;">
      You'll hear from us when something worth your time surfaces.
    </p>

    <p style="margin:0 0 20px;">
      We appreciate you taking the time to share your Dreams and your Gives.
    </p>

    <p style="margin:0 0 20px;">
      We've already begun hunting for the people with the opportunities, skills, and resources
      to support your goals.
    </p>

    ${ctaButton("View Your Profile →", dashboardUrl, brand.accentColor)}

    <p style="margin:32px 0 0;font-size:16px;line-height:1.6;color:#0b0b0b;">
      We know some good will come from this.<br />
      ${escapeHtml(args.organizerName)}, ${escapeHtml(args.eventName)}
    </p>
  `;

  const html = renderShell({
    body,
    logoUrl: brand.logoUrl,
    accentColor: brand.accentColor,
    preheader: `You're officially part of ${escapeHtml(args.eventName)}'s exclusive dream network!`,
  });

  try {
    const sent = await sendEmail({
      from: organizerSender(args.senderName ?? args.organizerName),
      replyTo: args.replyTo ?? undefined,
      to: args.to,
      subject: `You're officially part of ${args.eventName}'s exclusive dream network!`,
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
