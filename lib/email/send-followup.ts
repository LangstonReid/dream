import { APP_URL, DREAM_ORANGE } from "./_brand";
import { renderShell } from "./_layout";
import { EMAIL_FROM, type SendResult, transporter } from "./_transport";

interface CommonFollowupArgs {
  to: string;
  recipientFirstName: string;
  matchFirstName: string;
  matchFullName: string;
  matchOccupation: string;
  matchPhotoUrl: string | null;
  eventName: string;
  matchId: string;
  attendeeToken: string;
  organizerName: string;
}

interface DreamerFollowupArgs extends CommonFollowupArgs {
  version: "dreamer";
  /** AI-phrased one-line summary of the recipient's Dream. */
  dreamLabel: string;
}

interface GiverFollowupArgs extends CommonFollowupArgs {
  version: "giver";
  /** AI-phrased one-line summary of the recipient's Give. */
  giveLabel: string;
}

export type FollowupArgs = DreamerFollowupArgs | GiverFollowupArgs;

function initialsFor(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return (parts[0][0] ?? "?").toUpperCase();
  return ((parts[0][0] ?? "") + (parts[parts.length - 1][0] ?? "")).toUpperCase();
}

function avatar(args: CommonFollowupArgs): string {
  if (args.matchPhotoUrl) {
    return `<img src="${args.matchPhotoUrl}" alt="" width="56" height="56" style="display:block;width:56px;height:56px;border-radius:50%;object-fit:cover;border:0;" />`;
  }
  return `
    <div style="width:56px;height:56px;border-radius:50%;background:#f1f1f1;color:#0b0b0b;font-weight:700;font-size:18px;line-height:56px;text-align:center;letter-spacing:0.5px;">
      ${initialsFor(args.matchFullName)}
    </div>`;
}

function matchCard(args: FollowupArgs): string {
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

function buttonRow(label: string, href: string): string {
  return `
    <tr>
      <td style="padding:6px 0;">
        <a href="${href}"
           style="display:inline-block;padding:13px 22px;font-size:15px;font-weight:600;color:#0b0b0b;text-decoration:none;border:1px solid #d6d6d6;border-radius:8px;background:#ffffff;">
          ${label}
        </a>
      </td>
    </tr>`;
}

function buttons(args: FollowupArgs): string {
  const base = `${APP_URL}/match/${args.matchId}`;
  const t = `?token=${args.attendeeToken}`;
  return `
    <table cellpadding="0" cellspacing="0" role="presentation" style="margin:18px 0 0;">
      ${buttonRow("We connected →", `${base}/connected${t}`)}
      ${buttonRow("I want to reach out →", `${base}/reach-out${t}`)}
      ${buttonRow("It wasn't the right fit →", `${base}/declined${t}`)}
    </table>`;
}

function footer(args: CommonFollowupArgs): string {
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
 * Email 08 — Post-event follow-up. Auto-fires 48h after event end.
 * One per match per attendee. Dreamer/Giver variants share the same template
 * shape; the match card swaps the pill label and signal text.
 */
export async function sendFollowupEmail(
  args: FollowupArgs,
): Promise<SendResult> {
  const subject = `${args.recipientFirstName}, did you connect with ${args.matchFirstName}?`;

  const body = `
    <h1 style="margin:0 0 16px;font-size:24px;font-weight:700;color:#0b0b0b;line-height:1.25;letter-spacing:-0.3px;">
      ${args.recipientFirstName}, did you connect with ${args.matchFirstName}?
    </h1>

    <p style="margin:0 0 4px;font-size:16px;color:#0b0b0b;line-height:1.6;">
      You were matched at <strong>${args.eventName}</strong>. We wanted to check in and see how it went.
    </p>

    ${matchCard(args)}

    ${buttons(args)}

    ${footer(args)}
  `;

  const html = renderShell({
    body,
    logoUrl: null,
    accentColor: DREAM_ORANGE,
    dreamHeader: true,
    preheader: `${args.recipientFirstName}, did you connect with ${args.matchFirstName}?`,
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
