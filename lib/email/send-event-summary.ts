import { DREAM_LOGO_LIGHT_URL } from "./_brand";
import { escapeHtml } from "./_layout";
import { eventSender, sendEmail } from "./_transport";
import { unsubscribeUrl } from "./unsubscribe";

interface SendEventSummaryArgs {
  /** event_attendees.unsubscribe_token of the recipient. */
  unsubscribeToken?: string | null;
  to: string;
  organizerName: string;
  eventId: string;
  eventName: string;
  stats: {
    dreamsSubmitted: number;
    givesOffered: number;
    matchesMade: number;
    contactsUnlocked: number;
  };
}

/**
 * Post-event summary email to the organizer (spec M3).
 *
 * Fires once per event, after the event_date has passed. Renders the same
 * four recap metrics the organizer sees in the Event Recap block on the
 * dashboard, Dreams submitted, Gives offered, matches made, contacts
 * unlocked, so the email is effectively a shareable receipt of event
 * outcomes.
 */
export async function sendEventSummaryEmail({
  to,
  unsubscribeToken,
  organizerName,
  eventId,
  eventName,
  stats,
}: SendEventSummaryArgs): Promise<{ success: boolean; error?: string }> {
  const dashboardUrl = `${process.env.NEXT_PUBLIC_APP_URL}/dashboard/events/${eventId}`;

  const stat = (value: number, label: string): string => `
    <td align="center" style="padding:18px 14px;border:1px solid #ececec;border-radius:12px;background:#ffffff;">
      <div style="font-size:32px;font-weight:700;color:#0b0b0b;line-height:1;">
        ${value.toLocaleString()}
      </div>
      <div style="font-size:11px;color:#666666;text-transform:uppercase;letter-spacing:1.2px;margin-top:6px;font-weight:600;">
        ${label}
      </div>
    </td>`;

  try {
    const sent = await sendEmail({
      from: eventSender(eventName),
      unsubscribeUrl: unsubscribeUrl(unsubscribeToken),
      to,
      subject: `Your recap from ${eventName}`,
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
                      <img src="${DREAM_LOGO_LIGHT_URL}" alt="Dream" height="32" style="display:block;height:32px;width:auto;border:0;outline:none;text-decoration:none;" />
                    </td>
                  </tr>

                  <!-- Body -->
                  <tr>
                    <td style="padding:40px;color:#1a1a1a;">

                      <p style="margin:0 0 8px;font-size:13px;color:#666666;text-transform:uppercase;letter-spacing:1.5px;font-weight:600;">
                        Your recap
                      </p>

                      <h1 style="margin:0 0 24px;font-size:24px;font-weight:700;color:#0b0b0b;line-height:1.25;">
                        ${escapeHtml(eventName)}
                      </h1>

                      <p style="margin:0 0 28px;font-size:15px;line-height:1.6;color:#333333;">
                        Hi ${escapeHtml(organizerName)}, your event wrapped. Here's the
                        shape of what your community built together.
                      </p>

                      <!-- Stats grid, 2x2 table of numbers -->
                      <table width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 28px;">
                        <tr>
                          ${stat(stats.dreamsSubmitted, "Dreams Submitted")}
                          <td style="width:12px;"></td>
                          ${stat(stats.givesOffered, "Gives Offered")}
                        </tr>
                        <tr><td colspan="3" style="height:12px;"></td></tr>
                        <tr>
                          ${stat(stats.matchesMade, "Matches Made")}
                          <td style="width:12px;"></td>
                          ${stat(stats.contactsUnlocked, "Contacts Unlocked")}
                        </tr>
                      </table>

                      <p style="margin:0 0 28px;font-size:14px;line-height:1.6;color:#555555;">
                        Every introduction that lands, every "coffee next
                        Tuesday," every cofounder intro, every warm handoff, started with one of these.
                      </p>

                      <!-- CTA -->
                      <table cellpadding="0" cellspacing="0" style="margin:0 0 32px;">
                        <tr>
                          <td style="border-radius:8px;background:#363C83;">
                            <a href="${dashboardUrl}"
                               style="display:inline-block;padding:14px 28px;font-size:15px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:8px;">
                              Open event dashboard →
                            </a>
                          </td>
                        </tr>
                      </table>

                      <hr style="border:none;border-top:1px solid #eeeeee;margin:0 0 24px;" />

                      <p style="margin:0;font-size:14px;color:#444444;line-height:1.6;">
                        Thanks for trusting Dream to run the match-making for
                        this one. See you on the next event.
                      </p>

                    </td>
                  </tr>

                  <!-- Footer -->
                  <tr>
                    <td style="background:#f9f9f9;padding:20px 40px;border-top:1px solid #eeeeee;">
                      <p style="margin:0;font-size:12px;color:#999999;line-height:1.5;">
                        You received this because your event just concluded.
                        Recap emails fire once per event.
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
