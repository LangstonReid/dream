import nodemailer from 'nodemailer';

const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.GMAIL_USER,
    pass: process.env.GMAIL_APP_PASSWORD,
  },
});

export async function sendInviteEmail({
  to,
  name,
  eventName,
  eventId,
  token,
  organizerName,
  organizerEmail,
}: {
  to: string;
  name: string;
  eventName: string;
  eventId: string;
  token: string;
  organizerName: string;
  organizerEmail: string;
}): Promise<{ success: boolean; error?: string }> {
  const entryUrl = `${process.env.NEXT_PUBLIC_APP_URL}/event/${eventId}?token=${token}`;

  try {
    await transporter.sendMail({
      from: `"The Dream Team" <${process.env.GMAIL_USER}>`,
      to,
      subject: `You've been invited to ${eventName} — Claim your spot`,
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
                        You have been invited to <strong>${eventName}</strong> — a Dream matching experience
                        designed to connect people through what they need and what they can offer.
                      </p>

                      <p style="margin:0 0 32px;font-size:15px;line-height:1.6;">
                        <strong>${organizerName}</strong> has added you as an attendee. To complete your
                        registration and share your Dreams and Gives, click the button below.
                      </p>

                      <!-- CTA Button -->
                      <table cellpadding="0" cellspacing="0" style="margin:0 0 32px;">
                        <tr>
                          <td style="border-radius:8px;background:#f97316;">
                            <a href="${entryUrl}"
                               style="display:inline-block;padding:14px 28px;font-size:15px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:8px;">
                              Join the Event →
                            </a>
                          </td>
                        </tr>
                      </table>

                      <p style="margin:0 0 24px;font-size:13px;color:#666666;line-height:1.5;">
                        This link is personal to you and expires in <strong>12 hours</strong>.
                        Please do not share it with anyone.
                      </p>

                      <hr style="border:none;border-top:1px solid #eeeeee;margin:0 0 24px;" />

                      <p style="margin:0 0 12px;font-size:14px;color:#444444;line-height:1.6;">
                        Once you join, you will be guided through a short onboarding flow where you can:
                      </p>
                      <ul style="margin:0 0 24px;padding-left:20px;font-size:14px;color:#444444;line-height:1.8;">
                        <li>Share up to 3 <strong>Dreams</strong> — things you are looking for or hoping to receive</li>
                        <li>Share up to 3 <strong>Gives</strong> — things you can offer to others</li>
                      </ul>

                      <p style="margin:0 0 24px;font-size:14px;color:#444444;line-height:1.6;">
                        Your matches will be revealed on your personal dashboard after the event organizer
                        reviews and confirms them.
                      </p>

                      <p style="margin:0 0 32px;font-size:14px;color:#444444;line-height:1.6;">
                        If you have any questions, reach out to
                        <strong>${organizerName}</strong> at
                        <a href="mailto:${organizerEmail}" style="color:#f97316;text-decoration:none;">${organizerEmail}</a>.
                      </p>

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
                        You received this email because you were added as an attendee.
                        If this was a mistake, you can safely ignore this message.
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
