import nodemailer from 'nodemailer';

const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.GMAIL_USER,
    pass: process.env.GMAIL_APP_PASSWORD,
  },
});

export async function sendDashboardEmail({
  to,
  name,
  eventName,
  eventId,
  token,
}: {
  to: string;
  name: string;
  eventName: string;
  eventId: string;
  token: string;
}): Promise<{ success: boolean; error?: string }> {
  const dashboardUrl = `${process.env.NEXT_PUBLIC_APP_URL}/event/${eventId}/dashboard?token=${token}`;

  try {
    await transporter.sendMail({
      from: `"The Dream Team" <${process.env.GMAIL_USER}>`,
      to,
      subject: `Your dashboard is ready — ${eventName}`,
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

                      <p style="margin:0 0 20px;font-size:15px;line-height:1.6;">Hi ${name},</p>

                      <p style="margin:0 0 20px;font-size:15px;line-height:1.6;">
                        You've successfully completed onboarding for <strong>${eventName}</strong>. 🎉
                      </p>

                      <p style="margin:0 0 32px;font-size:15px;line-height:1.6;">
                        Your personal dashboard is now ready. You can view your Dreams, Gives, and — once
                        the organizer reviews them — your matches with other attendees.
                      </p>

                      <!-- CTA Button -->
                      <table cellpadding="0" cellspacing="0" style="margin:0 0 32px;">
                        <tr>
                          <td style="border-radius:8px;background:#f97316;">
                            <a href="${dashboardUrl}"
                               style="display:inline-block;padding:14px 28px;font-size:15px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:8px;">
                              View My Dashboard →
                            </a>
                          </td>
                        </tr>
                      </table>

                      <p style="margin:0 0 24px;font-size:13px;color:#666666;line-height:1.5;">
                        This link is personal to you and does not expire.
                        Bookmark it to revisit your dashboard at any time.
                      </p>

                      <hr style="border:none;border-top:1px solid #eeeeee;margin:0 0 24px;" />

                      <p style="margin:0;font-size:15px;color:#1a1a1a;line-height:1.6;">
                        See you at <strong>${eventName}</strong>,<br/>
                        <span style="color:#666666;">The Dream Team</span>
                      </p>

                    </td>
                  </tr>

                  <!-- Footer -->
                  <tr>
                    <td style="background:#f9f9f9;padding:20px 40px;border-top:1px solid #eeeeee;">
                      <p style="margin:0;font-size:12px;color:#999999;line-height:1.5;">
                        You received this email because you completed onboarding for ${eventName}.
                        If you have any questions, contact your event organizer.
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
