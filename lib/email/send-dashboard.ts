import { APP_URL, resolveBrand } from "./_brand";
import { ctaButton, renderShell, signOff } from "./_layout";
import { EMAIL_FROM, type SendResult, transporter } from "./_transport";

interface SendWelcomeArgs {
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
 * Email 03 — Welcome, You're In! Sent immediately after onboarding completion.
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

  const returningLine = args.isReturning
    ? `<p style="margin:0 0 20px;">Your existing Dream profile is already live for this event — no extra setup needed on your end.</p>`
    : "";

  const body = `
    <p style="margin:0 0 20px;">Hey ${args.firstName},</p>

    <p style="margin:0 0 20px;">
      You're officially part of <strong>${args.eventName}</strong>'s exclusive dream network! You'll hear from us when something worth your time surfaces.
    </p>

    ${returningLine}

    <p style="margin:0 0 20px;">
      We appreciate you taking the time to share your Dreams and your Gives. We've already begun hunting for the people with the opportunities, skills, and resources to support your goals.
    </p>

    ${ctaButton("View Your Profile →", dashboardUrl, brand.accentColor)}

    ${signOff(args.organizerName)}
  `;

  const html = renderShell({
    body,
    logoUrl: brand.logoUrl,
    accentColor: brand.accentColor,
    preheader: `You're in. We're already finding you a match.`,
  });

  try {
    await transporter.sendMail({
      from: EMAIL_FROM,
      to: args.to,
      subject: `Congratulations ${args.firstName} You're in! We're already finding you a match.`,
      html,
    });
    return { success: true };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Unknown error",
    };
  }
}
