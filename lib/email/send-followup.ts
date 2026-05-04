import nodemailer from 'nodemailer';

const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.GMAIL_USER,
    pass: process.env.GMAIL_APP_PASSWORD,
  },
});

export async function sendFollowupEmail({
  to,
  attendeeFirstName,
  matchFirstName,
  eventName,
  matchId,
  attendeeToken,
  relevantText,
}: {
  to: string;
  attendeeFirstName: string;
  matchFirstName: string;
  eventName: string;
  matchId: string;
  attendeeToken: string;
  /** The Give or Dream text that connected them */
  relevantText: string;
}): Promise<{ success: boolean; error?: string }> {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? '';
  const connectedUrl = `${appUrl}/match/${matchId}/connected?token=${attendeeToken}`;
  const reachOutUrl = `${appUrl}/match/${matchId}/reach-out?token=${attendeeToken}`;
  const declinedUrl = `${appUrl}/match/${matchId}/declined?token=${attendeeToken}`;

  try {
    await transporter.sendMail({
      from: `"The Dream Team" <${process.env.GMAIL_USER}>`,
      to,
      subject: `${attendeeFirstName}, did you connect with ${matchFirstName}?`,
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

                  <!-- Header -->
                  <tr>
                    <td style="background:#0b0b0b;padding:28px 40px;">
                      <span style="font-size:22px;font-weight:700;color:#ffffff;letter-spacing:-0.5px;">Dream</span>
                    </td>
                  </tr>

                  <!-- Body -->
                  <tr>
                    <td style="padding:40px;color:#1a1a1a;">

                      <p style="margin:0 0 20px;font-size:15px;line-height:1.6;">Hi ${attendeeFirstName},</p>

                      <p style="margin:0 0 24px;font-size:15px;line-height:1.6;">
                        A little while ago we introduced you to <strong>${matchFirstName}</strong> at <strong>${eventName}</strong>.
                        We'd love to know how it went.
                      </p>

                      <!-- Match card reminder -->
                      <table cellpadding="0" cellspacing="0" width="100%" style="margin:0 0 32px;border:1px solid #e5e5e5;border-radius:10px;overflow:hidden;">
                        <tr>
                          <td style="padding:20px 24px;background:#fafafa;">
                            <p style="margin:0 0 6px;font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:0.08em;color:#999999;">Your match</p>
                            <p style="margin:0 0 12px;font-size:16px;font-weight:700;color:#1a1a1a;">${matchFirstName}</p>
                            <p style="margin:0;font-size:14px;color:#555555;line-height:1.5;font-style:italic;">"${relevantText}"</p>
                          </td>
                        </tr>
                      </table>

                      <!-- CTA links -->
                      <p style="margin:0 0 16px;font-size:14px;font-weight:600;color:#1a1a1a;">What happened?</p>

                      <table cellpadding="0" cellspacing="0" style="margin:0 0 12px;">
                        <tr>
                          <td style="border-radius:8px;background:#0b0b0b;">
                            <a href="${connectedUrl}"
                               style="display:inline-block;padding:12px 24px;font-size:14px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:8px;">
                              We connected
                            </a>
                          </td>
                        </tr>
                      </table>

                      <table cellpadding="0" cellspacing="0" style="margin:0 0 12px;">
                        <tr>
                          <td style="border-radius:8px;border:1.5px solid #e5e5e5;">
                            <a href="${reachOutUrl}"
                               style="display:inline-block;padding:12px 24px;font-size:14px;font-weight:600;color:#1a1a1a;text-decoration:none;border-radius:8px;">
                              I want to reach out
                            </a>
                          </td>
                        </tr>
                      </table>

                      <p style="margin:0 0 32px;">
                        <a href="${declinedUrl}" style="font-size:13px;color:#999999;text-decoration:underline;">
                          It wasn't the right fit
                        </a>
                      </p>

                      <hr style="border:none;border-top:1px solid #eeeeee;margin:0 0 24px;" />

                      <p style="margin:0;font-size:14px;color:#666666;line-height:1.6;">
                        The Dream Team
                      </p>

                    </td>
                  </tr>

                  <!-- Footer -->
                  <tr>
                    <td style="background:#f9f9f9;padding:20px 40px;border-top:1px solid #eeeeee;">
                      <p style="margin:0;font-size:12px;color:#999999;line-height:1.5;">
                        You received this email because you were matched with another attendee at ${eventName}.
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
    return { success: true };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Unknown error',
    };
  }
}
