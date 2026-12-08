import { APP_URL, resolveBrand } from "./_brand";
import { ctaButton, escapeHtml, renderShell } from "./_layout";
import { eventSender, type SendResult, sendEmail } from "./_transport";
import { unsubscribeUrl } from "./unsubscribe";

interface SendMessageNotificationArgs {
  /** event_attendees.unsubscribe_token of the recipient. */
  unsubscribeToken?: string | null;
  to: string;
  recipientName: string;
  senderName: string;
  eventName: string;
  eventId: string;
  matchId: string;
  token: string;
  organizerName?: string | null;
  organizerLogoUrl?: string | null;
  organizerAccentColor?: string | null;
}

function firstName(value: string): string {
  return value.trim().split(/\s+/)[0] || value;
}

export async function sendMessageNotificationEmail(
  args: SendMessageNotificationArgs,
): Promise<SendResult> {
  const brand = resolveBrand({
    logoUrl: args.organizerLogoUrl,
    accentColor: args.organizerAccentColor,
    organizerName: args.organizerName,
  });
  const senderFirstName = firstName(args.senderName);
  const dashboardUrl = `${APP_URL}/event/${args.eventId}/dashboard?token=${encodeURIComponent(args.token)}&tab=messages&match=${args.matchId}`;
  const safeRecipientName = escapeHtml(args.recipientName);
  const safeSenderName = escapeHtml(args.senderName);
  const safeEventName = escapeHtml(args.eventName);

  const body = `
    <p style="margin:0 0 20px;">Hey ${escapeHtml(safeRecipientName)},</p>

    <p style="margin:0 0 20px;">
      <strong>${escapeHtml(safeSenderName)}</strong> sent you a new message from your <strong>${escapeHtml(safeEventName)}</strong> match.
    </p>

    ${ctaButton("Open message", dashboardUrl, brand.accentColor)}

    <p style="margin:0;font-size:13px;color:#666666;line-height:1.6;">
      This conversation is private to you and your match.
    </p>
  `;

  const html = renderShell({
    unsubscribeUrl: unsubscribeUrl(args.unsubscribeToken),
    body,
    logoUrl: brand.logoUrl,
    accentColor: brand.accentColor,
    preheader: `${escapeHtml(senderFirstName)} sent you a message from ${escapeHtml(args.eventName)}.`,
  });

  try {
    const sent = await sendEmail({
      from: eventSender(args.eventName),
      unsubscribeUrl: unsubscribeUrl(args.unsubscribeToken),
      to: args.to,
      subject: `New message from ${senderFirstName} at ${args.eventName}`,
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
