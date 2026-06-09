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

interface SendContactRevealParams {
  to: string;
  recipientName: string;
  otherName: string;
  otherEmail: string;
  role: "giver" | "receiver";
  eventName: string;
  eventId: string;
  token: string;
}

/**
 * Sent to BOTH parties of a match the moment it reaches `unlocked`. Reveals
 * the other person's name and email and invites them to make contact.
 */
export async function sendContactRevealEmail({
  to,
  recipientName,
  otherName,
  otherEmail,
  role,
  eventName,
  eventId,
  token,
}: SendContactRevealParams): Promise<{ success: boolean; error?: string }> {
  const dashboardUrl = `${process.env.NEXT_PUBLIC_APP_URL}/event/${eventId}/dashboard?token=${token}`;
  const roleLine =
    role === "giver"
      ? `<strong>${otherName}</strong> would love to receive what you have to offer.`
      : `<strong>${otherName}</strong> can help with one of your dreams.`;

  try {
    await transporter.sendMail({
      from: `"The Dream Team" <${process.env.EMAIL_FROM}>`,
      to,
      subject: `Your match is unlocked — meet ${otherName}`,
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
                      <p style="margin:0 0 20px;font-size:15px;line-height:1.6;">Hi ${recipientName},</p>

                      <p style="margin:0 0 20px;font-size:15px;line-height:1.6;">
                        Your match in <strong>${eventName}</strong> is now unlocked. ${roleLine}
                      </p>

                      <table cellpadding="0" cellspacing="0" style="width:100%;background:#fff7ed;border:1px solid #fed7aa;border-radius:12px;margin:0 0 28px;">
                        <tr>
                          <td style="padding:20px 24px;">
                            <p style="margin:0 0 6px;font-size:11px;text-transform:uppercase;letter-spacing:0.08em;color:#9a3412;font-weight:700;">Your Match</p>
                            <p style="margin:0 0 4px;font-size:18px;font-weight:700;color:#1a1a1a;">${otherName}</p>
                            <p style="margin:0;font-size:14px;color:#6b7280;">
                              <a href="mailto:${otherEmail}" style="color:#ed295d;text-decoration:none;">${otherEmail}</a>
                            </p>
                          </td>
                        </tr>
                      </table>

                      <table cellpadding="0" cellspacing="0" style="margin:0 0 28px;">
                        <tr>
                          <td style="border-radius:8px;background:#ed295d;">
                            <a href="${dashboardUrl}"
                               style="display:inline-block;padding:14px 28px;font-size:15px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:8px;">
                              Open Your Dashboard →
                            </a>
                          </td>
                        </tr>
                      </table>

                      <p style="margin:0 0 16px;font-size:13px;color:#666666;line-height:1.6;">
                        This is a safe, trusted space. Reach out once and give them time to respond.
                        On your dashboard you can also copy a suggested intro message to make it easy.
                      </p>

                      <p style="margin:0;font-size:15px;color:#1a1a1a;line-height:1.6;">
                        Best,<br/>
                        <span style="color:#666666;">The Dream Team</span>
                      </p>
                    </td>
                  </tr>

                  <tr>
                    <td style="background:#f9f9f9;padding:20px 40px;border-top:1px solid #eeeeee;">
                      <p style="margin:0;font-size:12px;color:#999999;line-height:1.5;">
                        You received this email because your match was accepted in ${eventName}.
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
