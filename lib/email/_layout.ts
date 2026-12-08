import { DREAM_LOGO_DARK_URL, DREAM_LOGO_LIGHT_URL } from "./_brand";

export interface ShellOptions {
  /** Inner body HTML (the email's actual content). */
  body: string;
  /** Top-left logo. Pass `null` to render the Dream wordmark fallback. */
  logoUrl: string | null;
  /** Accent color (CTA fill). */
  accentColor: string;
  /** When true, force Dream wordmark in header (Email 05 / 06). */
  dreamHeader?: boolean;
  /** Compact header, no logo box, tiny wordmark only (Email 06). */
  minimal?: boolean;
  /** Preview text shown in inbox preview line. */
  preheader?: string;
  /**
   * One-click opt-out link. Present on every lifecycle email (matches,
   * reminders, follow-ups, chat). Absent on sign-in and invite emails.
   */
  unsubscribeUrl?: string;
  /**
   * Why the reader is getting this. Defaults to the attendee wording; an email
   * to an organizer says its own.
   */
  footerNote?: string;
  /** Where the reader chooses which emails they get. Shown before the opt-out. */
  manageUrl?: string;
  manageLabel?: string;
}

const FONT_STACK = `-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif`;

function header(opts: ShellOptions): string {
  if (opts.minimal) {
    return `
      <tr>
        <td style="padding:28px 24px 8px;">
          ${dreamLogo(24)}
        </td>
      </tr>`;
  }

  if (opts.dreamHeader || !opts.logoUrl) {
    return `
      <tr>
        <td style="padding:28px 24px 12px;">
          ${dreamLogo(40)}
        </td>
      </tr>`;
  }

  return `
    <tr>
      <td style="padding:28px 24px 12px;">
        <img src="${escapeHtml(opts.logoUrl)}" alt="" height="40" style="display:block;height:40px;width:auto;border:0;outline:none;text-decoration:none;" />
      </td>
    </tr>`;
}

function footer(opts: ShellOptions): string {
  if (!opts.unsubscribeUrl) return "";
  const note = opts.footerNote
    ? escapeHtml(opts.footerNote)
    : "You are getting this because you joined an event on Dream.";
  const manage = opts.manageUrl
    ? `<a href="${escapeHtml(opts.manageUrl)}" style="color:#857876;text-decoration:underline;">${escapeHtml(opts.manageLabel ?? "Manage emails")}</a> or `
    : "";
  return `
    <tr>
      <td style="padding:0 24px 32px;font-size:12px;line-height:1.6;color:#857876;">
        ${note}
        ${manage}<a href="${opts.unsubscribeUrl}" style="color:#857876;text-decoration:underline;">Stop these emails</a>.
      </td>
    </tr>`;
}

function dreamLogo(height: number): string {
  return `
    <img class="dream-logo-default" src="${DREAM_LOGO_DARK_URL}" alt="Dream" height="${height}" style="display:block;height:${height}px;width:auto;border:0;outline:none;text-decoration:none;" />
    <img class="dream-logo-dark" src="${DREAM_LOGO_LIGHT_URL}" alt="Dream" height="${height}" style="display:none;height:${height}px;width:auto;border:0;outline:none;text-decoration:none;" />`;
}

export function renderShell(opts: ShellOptions): string {
  const preheader = opts.preheader
    ? `<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${opts.preheader}</div>`
    : "";

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <style type="text/css">
    @media (prefers-color-scheme: dark) {
      .dream-logo-default { display: none !important; }
      .dream-logo-dark { display: block !important; }
    }
  </style>
</head>
<body style="margin:0;padding:0;background:#ffffff;font-family:${FONT_STACK};color:#0b0b0b;">
  ${preheader}
  <table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="background:#ffffff;padding:0;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" role="presentation" style="max-width:600px;width:100%;background:#ffffff;">
          ${header(opts)}
          <tr>
            <td style="padding:8px 24px 40px;color:#0b0b0b;font-size:16px;line-height:1.6;">
              ${opts.body}
            </td>
          </tr>
          ${footer(opts)}
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export function ctaButton(
  label: string,
  href: string,
  accentColor: string,
): string {
  return `
    <table cellpadding="0" cellspacing="0" role="presentation" style="margin:24px 0;">
      <tr>
        <td style="border-radius:6px;background:${escapeHtml(accentColor)};">
          <a href="${href}"
             style="display:inline-block;padding:14px 32px;font-size:15px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:6px;">
            ${label}
          </a>
        </td>
      </tr>
    </table>`;
}

/** Organizer-voice sign-off. Always the organizer's own name, never ours. */
export function signOff(organizerName: string, eventName: string): string {
  return `
    <p style="margin:32px 0 0;font-size:16px;line-height:1.6;color:#0b0b0b;">
      We know some good will come from this.<br />
      ${escapeHtml(organizerName)}, ${escapeHtml(eventName)}
    </p>`;
}

export function dreamSignOff(line: string): string {
  return `
    <p style="margin:32px 0 0;font-size:16px;line-height:1.6;color:#0b0b0b;">
      ${line}
    </p>
    <p style="margin:4px 0 0;font-size:15px;line-height:1.6;color:#555555;font-style:italic;">, The Dream Team
    </p>`;
}

/**
 * Email-safe avatar. Renders the photo when present, otherwise a circular tile
 * with the recipient's initials. Used in match cards, follow-ups, and any
 * surface where a profile photo appears in email.
 */
export function emailAvatar(opts: {
  fullName: string;
  photoUrl?: string | null;
  size?: number;
}): string {
  const size = opts.size ?? 56;
  if (opts.photoUrl) {
    return `<img src="${opts.photoUrl}" alt="" width="${size}" height="${size}" style="display:block;width:${size}px;height:${size}px;border-radius:50%;object-fit:cover;border:0;" />`;
  }
  const parts = opts.fullName.trim().split(/\s+/).filter(Boolean);
  let initials = "?";
  if (parts.length === 1) initials = (parts[0][0] ?? "?").toUpperCase();
  else if (parts.length > 1)
    initials = (
      (parts[0][0] ?? "") + (parts[parts.length - 1][0] ?? "")
    ).toUpperCase();

  const fontSize = Math.round(size * 0.32);
  return `
    <div style="width:${size}px;height:${size}px;border-radius:50%;background:#f1f1f1;color:#0b0b0b;font-weight:700;font-size:${fontSize}px;line-height:${size}px;text-align:center;letter-spacing:0.5px;">
      ${initials}
    </div>`;
}

/**
 * Escape a string for interpolation into email HTML. Every attendee- or
 * organizer-supplied value (names, occupations, dream and give text, phrased
 * sentences, event names) must pass through here. An attendee whose
 * occupation is `<a href="https://evil">Reset your password</a>` otherwise
 * sends a live link to their match under the organizer's name.
 */
export function escapeHtml(value: string | null | undefined): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
