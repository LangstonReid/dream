import { DREAM_LOGO_LIGHT_URL } from "./_brand";
import { escapeHtml } from "./_layout";
import { eventSender, sendEmail } from "./_transport";
import { unsubscribeUrl } from "./unsubscribe";

interface SendMatchDeletedParams {
  /** event_attendees.unsubscribe_token of the recipient. */
  unsubscribeToken?: string | null;
  to: string;
  recipientName: string;
  eventName: string;
  eventId: string;
  token: string;
}

/**
 * Sent to BOTH parties of a match when an organizer deletes it after a
 * notification has already been sent. Tone is informative, no shaming, no
 * justification, just "this match is no longer active, here's where to look
 * for new ones."
 */
export async function sendMatchDeletedEmail({
  to,
  unsubscribeToken,
  recipientName,
  eventName,
  eventId,
  token,
}: SendMatchDeletedParams): Promise<{ success: boolean; error?: string }> {
  const dashboardUrl = `${process.env.NEXT_PUBLIC_APP_URL}/event/${eventId}/dashboard?token=${token}`;

  try {
    const sent = await sendEmail({
      from: eventSender(eventName),
      unsubscribeUrl: unsubscribeUrl(unsubscribeToken),
      to,
      subject: `A match in ${eventName} has been removed`,
      html: `
        <!DOCTYPE html>
        <html lang="en">
        <head>
          <meta charset="UTF-8" />
          <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        </head>
        <body style="margin:0;padding:0;background:#f5f5f5;font-family:system-ui,-apple-system,sans-serif;">
          <table width="100%" cellpadding="0" cellspacing="0" style="background:#f5f5f5;padding:40px 0;">
            <tr>
              <td align="center">
                <table width="560" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,0.08);">

                  <tr>
                    <td style="background:#0b0b0b;padding:28px 40px;">
                      <img src="${DREAM_LOGO_LIGHT_URL}" alt="Dream" height="32" style="display:block;height:32px;width:auto;border:0;outline:none;text-decoration:none;" />
                    </td>
                  </tr>

                  <tr>
                    <td style="padding:40px;color:#1a1a1a;">
                      <p style="margin:0 0 20px;font-size:15px;line-height:1.6;">Hi ${escapeHtml(recipientName)},</p>

                      <p style="margin:0 0 20px;font-size:15px;line-height:1.6;">
                        Just letting you know that one of your matches in
                        <strong>${escapeHtml(eventName)}</strong> has been removed by the event organizer.
                        No action is needed from you.
                      </p>

                      <p style="margin:0 0 28px;font-size:15px;line-height:1.6;">
                        New matches may appear on your dashboard at any time. Keep an eye out.
                      </p>

                      <table cellpadding="0" cellspacing="0" style="margin:0 0 28px;">
                        <tr>
                          <td style="border-radius:8px;background:#363C83;">
                            <a href="${dashboardUrl}"
                               style="display:inline-block;padding:14px 28px;font-size:15px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:8px;">
                              Open Your Dashboard →
                            </a>
                          </td>
                        </tr>
                      </table>

                      <p style="margin:0;font-size:15px;color:#1a1a1a;line-height:1.6;">
                        Thanks,<br/>
                        <span style="color:#666666;">The Dream Team</span>
                      </p>
                    </td>
                  </tr>

                  <tr>
                    <td style="background:#f9f9f9;padding:20px 40px;border-top:1px solid #eeeeee;">
                      <p style="margin:0;font-size:12px;color:#999999;line-height:1.5;">
                        You received this email because a match you were part of was removed.
                      </p>
                    </td>
                  </tr>

                </table>
              </td>
            </tr>
          </table>
        </body>
        </html>
      `,
    });
    return sent;
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Unknown error",
    };
  }
}
