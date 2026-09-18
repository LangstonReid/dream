import { DREAM_ORANGE } from "./_brand";
import { ctaButton, escapeHtml, renderShell } from "./_layout";
import { eventSender, sendEmail } from "./_transport";
import { unsubscribeUrl } from "./unsubscribe";

interface SendContactRevealParams {
  /** event_attendees.unsubscribe_token of the recipient. */
  unsubscribeToken?: string | null;
  to: string;
  recipientName: string;
  otherName: string;
  otherEmail: string;
  role: "giver" | "receiver";
  eventName: string;
  eventId: string;
  token: string;
  organizerLogoUrl?: string | null;
  organizerAccentColor?: string | null;
}

/**
 * Sent to BOTH parties of a match the moment it reaches `unlocked`. Reveals
 * the other person's name and email and invites them to make contact.
 */
export async function sendContactRevealEmail({
  to,
  unsubscribeToken,
  recipientName,
  otherName,
  otherEmail,
  role,
  eventName,
  eventId,
  token,
  organizerLogoUrl,
  organizerAccentColor,
}: SendContactRevealParams): Promise<{ success: boolean; error?: string }> {
  const dashboardUrl = `${process.env.NEXT_PUBLIC_APP_URL}/event/${eventId}/dashboard?token=${token}`;
  const accentColor = organizerAccentColor?.trim() || DREAM_ORANGE;
  const roleLine =
    role === "giver"
      ? `<strong>${escapeHtml(otherName)}</strong> would love to receive what you have to offer.`
      : `<strong>${escapeHtml(otherName)}</strong> can help with one of your dreams.`;

  const body = `
    <p style="margin:0 0 20px;font-size:15px;line-height:1.6;">Hi ${escapeHtml(recipientName)},</p>

    <p style="margin:0 0 20px;font-size:15px;line-height:1.6;">
      Your match in <strong>${escapeHtml(eventName)}</strong> is now unlocked. ${roleLine}
    </p>

    <table cellpadding="0" cellspacing="0" style="width:100%;background:#fff7ed;border:1px solid #fed7aa;border-radius:12px;margin:0 0 28px;">
      <tr>
        <td style="padding:20px 24px;">
          <p style="margin:0 0 6px;font-size:11px;text-transform:uppercase;letter-spacing:0.08em;color:${accentColor};font-weight:700;">Your Match</p>
          <p style="margin:0 0 4px;font-size:18px;font-weight:700;color:#1a1a1a;">${escapeHtml(otherName)}</p>
          <p style="margin:0;font-size:14px;color:#6b7280;">
            <a href="mailto:${otherEmail}" style="color:${accentColor};text-decoration:none;">${otherEmail}</a>
          </p>
        </td>
      </tr>
    </table>

    ${ctaButton("Open Your Dashboard →", dashboardUrl, accentColor)}

    <p style="margin:0 0 16px;font-size:13px;color:#666666;line-height:1.6;">
      This is a safe, trusted space. Reach out once and give them time to respond.
      On your dashboard you can also copy a suggested intro message to make it easy.
    </p>

    <p style="margin:0;font-size:15px;color:#1a1a1a;line-height:1.6;">
      Best,<br/>
      <span style="color:#666666;">The Dream Team</span>
    </p>
  `;

  const html = renderShell({
    unsubscribeUrl: unsubscribeUrl(unsubscribeToken),
    body,
    logoUrl: organizerLogoUrl ?? null,
    accentColor,
    preheader: `Your match is unlocked, meet ${escapeHtml(otherName)}`,
  });

  try {
    const sent = await sendEmail({
      from: eventSender(eventName),
      unsubscribeUrl: unsubscribeUrl(unsubscribeToken),
      to,
      subject: `Your match is unlocked, meet ${otherName}`,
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
