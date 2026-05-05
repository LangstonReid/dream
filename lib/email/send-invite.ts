import { APP_URL, resolveBrand } from "./_brand";
import { ctaButton, renderShell, signOff } from "./_layout";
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
      <strong>${args.organizerName}</strong> requires you join their opportunity network.
    </p>

    <p style="margin:0 0 20px;">
      As a member, briefly tell us what opportunities, skills, or physical things you're most looking for right now to move yourself or your career forward, as well as what you can offer others. We'll match you directly with someone in this community who can genuinely offer what you want most to support your goals, and who can benefit from what you bring to the table too. This is something <strong>${args.organizerName}</strong> is offering to every member at no cost. Completely free. Just people exchanging expertise, resources, and opportunities to help each other move forward.
    </p>

    <p style="margin:0 0 8px;">
      Simply tap below now to join and we'll handle the rest.
    </p>

    ${ctaButton("Join the Event →", entryUrl, brand.accentColor)}

    <p style="margin:0 0 20px;font-size:15px;color:#444;">
      Takes two minutes and is worth a LOT more than that.
    </p>

    ${signOff(args.organizerName)}
  `;

  const html = renderShell({
    body,
    logoUrl: brand.logoUrl,
    accentColor: brand.accentColor,
    preheader: `${args.organizerName} requires you join their opportunity network.`,
  });

  try {
    await transporter.sendMail({
      from: EMAIL_FROM,
      to: args.to,
      subject: `Join ${args.eventName}'s exclusive opportunity network for attendees.`,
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
