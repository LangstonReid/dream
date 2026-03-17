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
  token,
}: {
  to: string;
  name: string;
  eventName: string;
  token: string;
}): Promise<{ success: boolean; error?: string }> {
  const entryUrl = `${process.env.NEXT_PUBLIC_APP_URL}/events/join/${token}`;

  try {
    await transporter.sendMail({
      from: `"Dreams Platform" <${process.env.GMAIL_USER}>`,
      to,
      subject: `You've been invited to ${eventName}`,
      html: `
        <div style="font-family: system-ui, sans-serif; max-width: 480px; margin: 0 auto;">
          <h2 style="color: #ed295d;">You're invited!</h2>
          <p>Hi ${name},</p>
          <p>You have been invited to attend <strong>${eventName}</strong>.</p>
          <p style="margin: 24px 0;">
            <a href="${entryUrl}"
               style="background:#ed295d;color:#fff;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:600;">
              Access Your Event
            </a>
          </p>
          <p style="color:#888;font-size:13px;">
            This link is unique to you — please do not share it.<br/>
            If you were not expecting this invitation, you can ignore this email.
          </p>
        </div>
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
