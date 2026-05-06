import { APP_URL, DREAM_ORANGE } from "./_brand";
import { renderShell } from "./_layout";
import { EMAIL_FROM, type SendResult, transporter } from "./_transport";

interface CommonReminderArgs {
  to: string;
  recipientFirstName: string;
  matchFirstName: string;
  matchFullName: string;
  matchOccupation: string;
  matchPhotoUrl: string | null;
  matchEmail: string | null;
  eventName: string;
  matchId: string;
  attendeeToken: string;
  organizerName: string;
}

interface DreamerReminderArgs extends CommonReminderArgs {
  version: "dreamer";
  dreamLabel: string;
}

interface GiverReminderArgs extends CommonReminderArgs {
  version: "giver";
  giveLabel: string;
}

export type ReachOutReminderArgs = DreamerReminderArgs | GiverReminderArgs;

function initialsFor(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return (parts[0][0] ?? "?").toUpperCase();
  return ((parts[0][0] ?? "") + (parts[parts.length - 1][0] ?? "")).toUpperCase();
}

function avatar(args: CommonReminderArgs): string {
  if (args.matchPhotoUrl) {
    return `<img src="${args.matchPhotoUrl}" alt="" width="56" height="56" style="display:block;width:56px;height:56px;border-radius:50%;object-fit:cover;border:0;" />`;
  }
  return `
    <div style="width:56px;height:56px;border-radius:50%;background:#f1f1f1;color:#0b0b0b;font-weight:700;font-size:18px;line-height:56px;text-align:center;letter-spacing:0.5px;">
      ${initialsFor(args.matchFullName)}
    </div>`;
}

function matchCard(args: ReachOutReminderArgs): string {
  const pillLabel = args.version === "dreamer" ? "YOUR DREAM" : "YOUR GIVE";
  const labelText =
    args.version === "dreamer" ? args.dreamLabel : args.giveLabel;

  return `
    <table cellpadding="0" cellspacing="0" role="presentation" width="100%" style="margin:24px 0 8px;border:1px solid #e8e8e8;border-radius:14px;background:#ffffff;">
      <tr>
        <td style="padding:20px 22px;">
          <p style="margin:0 0 14px;font-size:11px;font-weight:700;letter-spacing:0.12em;color:#888888;text-transform:uppercase;">
            Your match
          </p>
          <table cellpadding="0" cellspacing="0" role="presentation">
            <tr>
              <td style="padding-right:14px;vertical-align:middle;">
                ${avatar(args)}
              </td>
              <td style="vertical-align:middle;">
                <p style="margin:0;font-size:17px;font-weight:700;color:#0b0b0b;line-height:1.2;">
                  ${args.matchFullName}
                </p>
                <p style="margin:3px 0 0;font-size:13px;color:#666666;line-height:1.4;">
                  ${args.matchOccupation || ""}
                </p>
                ${
                  args.matchEmail
                    ? `<p style="margin:6px 0 0;font-size:13px;line-height:1.4;"><a href="mailto:${args.matchEmail}" style="color:${DREAM_ORANGE};text-decoration:none;font-weight:600;">${args.matchEmail}</a></p>`
                    : ""
                }
              </td>
            </tr>
          </table>
          <div style="margin-top:18px;">
            <span style="display:inline-block;padding:4px 10px;border-radius:999px;background:#fff1ea;color:${DREAM_ORANGE};font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;">
              ${pillLabel}
            </span>
            <p style="margin:8px 0 0;font-size:15px;color:#0b0b0b;line-height:1.5;">
              ${labelText}
            </p>
          </div>
        </td>
      </tr>
    </table>`;
}

function templates(args: ReachOutReminderArgs): string {
  const subject = encodeURIComponent(
    `${args.matchFirstName} — from ${args.eventName}`,
  );
  const body = encodeURIComponent(
    `Hi ${args.matchFirstName},\n\nWe were matched at ${args.eventName} — ` +
      (args.version === "dreamer"
        ? "I'd love a quick call to follow up on what you offered to support me with."
        : "I'd love a quick call to follow up on what you're working on.") +
      `\n\nDo you have 15 minutes this/next week?\n\n— ${args.recipientFirstName}`,
  );
  const mailto = args.matchEmail
    ? `mailto:${args.matchEmail}?subject=${subject}&body=${body}`
    : null;

  return `
    <p style="margin:24px 0 8px;font-size:13px;font-weight:700;color:#0b0b0b;text-transform:uppercase;letter-spacing:0.08em;">
      Suggested intro
    </p>
    <div style="border:1px solid #ececec;border-radius:10px;padding:14px 16px;background:#fafafa;font-size:14px;color:#444;line-height:1.6;">
      Hi ${args.matchFirstName}, we were matched at ${args.eventName} —
      ${
        args.version === "dreamer"
          ? "I'd love a quick call to follow up on what you offered to support me with."
          : "I'd love a quick call to follow up on what you're working on."
      }
      Do you have 15 minutes this/next week?<br/><br/>— ${args.recipientFirstName}
    </div>
    ${
      mailto
        ? `<p style="margin:14px 0 0;"><a href="${mailto}" style="color:${DREAM_ORANGE};text-decoration:none;font-weight:600;">Open in your email →</a></p>`
        : ""
    }
  `;
}

function footer(args: CommonReminderArgs): string {
  const unsubHref = `mailto:hello@dream.inc?subject=${encodeURIComponent(
    `Unsubscribe ${args.to}`,
  )}`;
  return `
    <hr style="border:none;border-top:1px solid #ececec;margin:32px 0 16px;" />
    <p style="margin:0;font-size:12px;color:#999999;line-height:1.5;">
      Sent by ${args.organizerName}. <a href="${unsubHref}" style="color:#999999;text-decoration:underline;">Unsubscribe</a>.
    </p>`;
}

/**
 * Reach-out reminder — fires 72h after the recipient clicked "I want to reach
 * out" on the Email 08 follow-up if no further action was taken. Hard ceiling:
 * one reminder, no further nudges.
 */
export async function sendReachOutReminderEmail(
  args: ReachOutReminderArgs,
): Promise<SendResult> {
  const subject = `Still want to reach out to ${args.matchFirstName}?`;

  const reachOutUrl = `${APP_URL}/match/${args.matchId}/reach-out?token=${args.attendeeToken}`;

  const body = `
    <h1 style="margin:0 0 16px;font-size:24px;font-weight:700;color:#0b0b0b;line-height:1.25;letter-spacing:-0.3px;">
      Still want to reach out to ${args.matchFirstName}?
    </h1>

    <p style="margin:0 0 4px;font-size:16px;color:#0b0b0b;line-height:1.6;">
      A couple days ago you opened ${args.matchFirstName}'s match from <strong>${args.eventName}</strong>. We're sending one quick nudge in case it's still on your list — here's everything you need to send a short note.
    </p>

    ${matchCard(args)}

    ${templates(args)}

    <p style="margin:24px 0 0;">
      <a href="${reachOutUrl}" style="display:inline-block;padding:13px 22px;font-size:15px;font-weight:600;color:#0b0b0b;text-decoration:none;border:1px solid #d6d6d6;border-radius:8px;background:#ffffff;">
        Open your match →
      </a>
    </p>

    ${footer(args)}
  `;

  const html = renderShell({
    body,
    logoUrl: null,
    accentColor: DREAM_ORANGE,
    dreamHeader: true,
    preheader: `Still want to reach out to ${args.matchFirstName}?`,
  });

  try {
    await transporter.sendMail({
      from: EMAIL_FROM,
      to: args.to,
      subject,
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
