import { APP_URL, DREAM_ORANGE } from "./_brand";
import { ctaButton, dreamSignOff, escapeHtml, renderShell } from "./_layout";
import { dreamSender, type SendResult, sendEmail } from "./_transport";

interface SendOrganizerWelcomeArgs {
  to: string;
  firstName: string;
}

/**
 * Email 05, sent when an organizer's account is approved and goes live.
 * Dream-branded (not organizer-branded). Orange + black only.
 */
export async function sendOrganizerWelcomeEmail(
  args: SendOrganizerWelcomeArgs,
): Promise<SendResult> {
  const createEventUrl = `${APP_URL}/dashboard/events/new`;

  const body = `
    <p style="margin:0 0 20px;font-size:18px;font-weight:700;">
      Congratulations${args.firstName ? `, ${escapeHtml(args.firstName)}` : ""}!
    </p>

    <p style="margin:0 0 20px;">
      Your Dream account has been approved and is officially live.
    </p>

    <p style="margin:0 0 20px;">
      Create your first community and event, invite your attendees, and let our platforms' matching engine do the work nobody else is doing for you. Start now and make your community more valuable, more sticky, and a lot more memorable.
    </p>

    ${ctaButton("Create Your First Event →", createEventUrl, DREAM_ORANGE)}

    <p style="margin:0 0 20px;">
      If you need anything getting set up, reach out to us at <a href="mailto:hello@dream.inc" style="color:${DREAM_ORANGE};text-decoration:none;font-weight:600;">hello@dream.inc</a> and you'll reach a real person. None of that AI customer support BS. We actually pick up :)
    </p>

    <p style="margin:0 0 20px;">
      The first matches you make will feel like magic.
    </p>

    ${dreamSignOff("We promise,")}
  `;

  const html = renderShell({
    body,
    logoUrl: null,
    accentColor: DREAM_ORANGE,
    dreamHeader: true,
    preheader: `Your Dream account is live. Go make your first match.`,
  });

  try {
    const sent = await sendEmail({
      from: dreamSender(),
      to: args.to,
      subject: `Congratulations! Your Dream account is live! Go make your first match.`,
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
