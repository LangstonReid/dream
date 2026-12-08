import { DREAM_ORANGE } from "./_brand";
import { ctaButton, escapeHtml, renderShell } from "./_layout";
import { eventSender, sendEmail } from "./_transport";
import { unsubscribeUrl } from "./unsubscribe";

interface SendCelebratoryParams {
  /** event_attendees.unsubscribe_token of the recipient. */
  unsubscribeToken?: string | null;
  to: string;
  recipientName: string;
  otherName: string;
  eventName: string;
  eventId: string;
  token: string;
  organizerLogoUrl?: string | null;
  organizerAccentColor?: string | null;
}

/**
 * Sent to the receiver after they accept a match. Tone is encouraging and
 * celebratory, distinct from the factual contact_reveal email and intended to
 * give the receiver a nudge to actually reach out.
 */
export async function sendCelebratoryEmail({
  to,
  unsubscribeToken,
  recipientName,
  otherName,
  eventName,
  eventId,
  token,
  organizerLogoUrl,
  organizerAccentColor,
}: SendCelebratoryParams): Promise<{ success: boolean; error?: string }> {
  const dashboardUrl = `${process.env.NEXT_PUBLIC_APP_URL}/event/${eventId}/dashboard?token=${token}`;
  const accentColor = organizerAccentColor?.trim() || DREAM_ORANGE;

  const body = `
    <p style="margin:0 0 16px;font-size:24px;line-height:1.3;font-weight:700;color:#0b0b0b;">
      Nice move, ${escapeHtml(recipientName)}.
    </p>

    <p style="margin:0 0 20px;font-size:15px;line-height:1.6;color:#0b0b0b;">
      Accepting a match is the first step. The next one is the most important: actually reaching out.
    </p>

    <p style="margin:0 0 28px;font-size:15px;line-height:1.6;color:#0b0b0b;">
      ${escapeHtml(otherName)} is expecting to hear from you. Most introductions that go nowhere fail because
      nobody sent the first message. A short note today is worth more than a perfect one next month.
    </p>

    ${ctaButton(`Open ${escapeHtml(eventName)} →`, dashboardUrl, accentColor)}

    <p style="margin:0 0 16px;font-size:13px;color:#666666;line-height:1.6;">
      We've drafted a suggested intro for you on your dashboard, copy, tweak, send.
    </p>

    <p style="margin:0;font-size:15px;color:#0b0b0b;line-height:1.6;">
      Cheering you on,<br/>
      <span style="color:#666666;">The Dream Team</span>
    </p>
  `;

  const html = renderShell({
    unsubscribeUrl: unsubscribeUrl(unsubscribeToken),
    body,
    logoUrl: organizerLogoUrl ?? null,
    accentColor,
    preheader: `Don't let this one slip, reach out to ${escapeHtml(otherName)}`,
  });

  try {
    const sent = await sendEmail({
      from: eventSender(eventName),
      unsubscribeUrl: unsubscribeUrl(unsubscribeToken),
      to,
      subject: `Don't let this one slip, reach out to ${otherName}`,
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
