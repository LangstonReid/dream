import { APP_URL, resolveBrand } from "./_brand";
import { ctaButton, renderShell } from "./_layout";
import { EMAIL_FROM, type SendResult, sendEmail } from "./_transport";

interface SendMessageNotificationArgs {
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

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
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
    <p style="margin:0 0 20px;">Hey ${safeRecipientName},</p>

    <p style="margin:0 0 20px;">
      <strong>${safeSenderName}</strong> sent you a new message from your <strong>${safeEventName}</strong> match.
    </p>

    ${ctaButton("Open message", dashboardUrl, brand.accentColor)}

    <p style="margin:0;font-size:13px;color:#666666;line-height:1.6;">
      This conversation is private to you and your match.
    </p>
  `;

  const html = renderShell({
    body,
    logoUrl: brand.logoUrl,
    accentColor: brand.accentColor,
    preheader: `${senderFirstName} sent you a message from ${args.eventName}.`,
  });

  try {
    await sendEmail({
      from: EMAIL_FROM,
      to: args.to,
      subject: `New message from ${senderFirstName} at ${args.eventName}`,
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
