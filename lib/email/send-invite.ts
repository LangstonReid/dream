import { APP_URL, resolveBrand } from "./_brand";
import { ctaButton, renderShell } from "./_layout";
import { EMAIL_FROM, type SendResult, transporter } from "./_transport";

interface SendInviteArgs {
  to: string;
  /** Attendee's first name (already split). */
  firstName: string;
  eventName: string;
  eventId: string;
  token: string;
  organizerName: string;
  organizerLogoUrl: string | null;
  organizerAccentColor: string | null;
  /** Reserved for backwards compatibility — not used in new template. */
  organizerEmail?: string;
}

export async function sendInviteEmail(
  args: SendInviteArgs,
): Promise<SendResult> {
  const brand = resolveBrand({
    logoUrl: args.organizerLogoUrl,
    accentColor: args.organizerAccentColor,
    organizerName: args.organizerName,
  });

  const entryUrl = `${APP_URL}/event/${args.eventId}?token=${args.token}`;

  const body = `
    <p style="margin:0 0 20px;">Hey ${args.firstName},</p>

    <p style="margin:0 0 20px;">
      ${args.eventName} has set up something special for every attendee.
    </p>

    <p style="margin:0 0 20px;">
      Before you arrive, you'll be matched with someone in this community who can offer
      exactly what you need right now... an opportunity, a skill, a resource, or the right advice
      to move you forward.
    </p>

    <p style="margin:0 0 20px;">
      Not random networking. A specific introduction, made for you.
    </p>

    <p style="margin:0 0 20px;">
      This is a required step for all ${args.eventName} attendees, and it's completely free. No
      spray-and-pray networking. No pitching. No awkward small talk. Just two people who
      should have already met.
    </p>

    ${ctaButton("Join the network →", entryUrl, brand.accentColor)}

    <p style="margin:32px 0 0;font-size:16px;line-height:1.6;color:#0b0b0b;">
      See you there,
    </p>
    <p style="margin:4px 0 0;font-size:16px;line-height:1.6;color:#0b0b0b;">
      ${args.organizerName}
    </p>
    <p style="margin:16px 0 0;font-size:14px;line-height:1.6;color:#555555;font-style:italic;">
      Powered by Dream
    </p>
  `;

  const html = renderShell({
    body,
    logoUrl: brand.logoUrl,
    accentColor: brand.accentColor,
    preheader: `${args.eventName} has set up something special for every attendee.`,
  });

  try {
    await transporter.sendMail({
      from: EMAIL_FROM,
      to: args.to,
      subject: `Your invitation to ${args.eventName}'s exclusive opportunity network`,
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
