import nodemailer from "nodemailer";

const transporter = nodemailer.createTransport({
  host: "smtp.resend.com",
  port: 465,
  secure: true,
  auth: {
    user: "resend",
    pass: process.env.RESEND_API_KEY,
  },
});

interface SendCelebratoryParams {
  to: string;
  recipientName: string;
  otherName: string;
  eventName: string;
  eventId: string;
  token: string;
}

/**
 * Sent to the receiver after they accept a match. Tone is encouraging and
 * celebratory — distinct from the factual contact_reveal email and intended to
 * give the receiver a nudge to actually reach out.
 */
export async function sendCelebratoryEmail({
  to,
  recipientName,
  otherName,
  eventName,
  eventId,
  token,
}: SendCelebratoryParams): Promise<{ success: boolean; error?: string }> {
  const dashboardUrl = `${process.env.NEXT_PUBLIC_APP_URL}/event/${eventId}/dashboard?token=${token}`;

  try {
    await transporter.sendMail({
      from: `"The Dream Team" <${process.env.EMAIL_FROM}>`,
      to,
      subject: `Don't let this one slip — reach out to ${otherName}`,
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
                      <span style="font-size:22px;font-weight:700;color:#ffffff;letter-spacing:-0.5px;">Dream</span>
                    </td>
                  </tr>

                  <tr>
                    <td style="padding:40px;color:#1a1a1a;">
                      <p style="margin:0 0 16px;font-size:24px;line-height:1.3;font-weight:700;">
                        🎉 Nice move, ${recipientName}.
                      </p>

                      <p style="margin:0 0 20px;font-size:15px;line-height:1.6;">
                        Accepting a match is the first step. The next one is the most important: actually reaching out.
                      </p>

                      <p style="margin:0 0 28px;font-size:15px;line-height:1.6;">
                        ${otherName} is expecting to hear from you. Most introductions that go nowhere fail because
                        nobody sent the first message. A short note today is worth more than a perfect one next month.
                      </p>

                      <table cellpadding="0" cellspacing="0" style="margin:0 0 28px;">
                        <tr>
                          <td style="border-radius:8px;background:#ed295d;">
                            <a href="${dashboardUrl}"
                               style="display:inline-block;padding:14px 28px;font-size:15px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:8px;">
                              Open ${eventName} →
                            </a>
                          </td>
                        </tr>
                      </table>

                      <p style="margin:0 0 16px;font-size:13px;color:#666666;line-height:1.6;">
                        We've drafted a suggested intro for you on your dashboard — copy, tweak, send.
                      </p>

                      <p style="margin:0;font-size:15px;color:#1a1a1a;line-height:1.6;">
                        Cheering you on,<br/>
                        <span style="color:#666666;">The Dream Team</span>
                      </p>
                    </td>
                  </tr>

                  <tr>
                    <td style="background:#f9f9f9;padding:20px 40px;border-top:1px solid #eeeeee;">
                      <p style="margin:0;font-size:12px;color:#999999;line-height:1.5;">
                        You received this email because you accepted a match in ${eventName}.
                      </p>
                    </td>
                  </tr>

                </table>
              </td>
            </tr>
            <tr>
              <td style="padding:0 24px 28px;font-size:13px;line-height:1.6;color:#999999;font-style:italic;">
                Powered by www.dream.inc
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
      error: err instanceof Error ? err.message : "Unknown error",
    };
  }
}
