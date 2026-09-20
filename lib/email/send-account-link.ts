import { APP_URL, DREAM_ORANGE } from "./_brand";
import { ctaButton, escapeHtml, renderShell } from "./_layout";
import { dreamSender, type SendResult, sendEmail } from "./_transport";

/**
 * Dream-voice account emails. Strings from the `email.*` table in
 * dream-attendee-account-brief.md, Section 7.5.
 */
export type AccountLinkPurpose =
  | "signin"
  | "setpassword"
  | "reset"
  | "noaccount";

interface SendAccountLinkArgs {
  to: string;
  purpose: AccountLinkPurpose;
  /** Full URL the button opens. For `noaccount`, the /join URL. */
  url: string;
  /** Latest event the person joined, for the recognition line. */
  eventName?: string | null;
  eventDate?: string | null;
}

const COPY: Record<
  AccountLinkPurpose,
  {
    subject: string;
    title: string;
    body: (email: string, event: string) => string;
    cta: string;
  }
> = {
  signin: {
    subject: "Your sign-in link for Dream",
    title: "Sign in to Dream",
    body: (email) =>
      `Press the button to sign in as ${email}. The link works once, for 15 minutes.`,
    cta: "Sign in",
  },
  setpassword: {
    subject: "Create your Dream password",
    title: "One step left",
    body: (email, event) =>
      `You joined Dream through ${event} and haven't set a password yet. Press the button to create one for ${email}. The link works once, for 15 minutes.`,
    cta: "Create my password",
  },
  reset: {
    subject: "Reset your Dream password",
    title: "Choose a new password",
    body: (email) =>
      `Press the button to choose a new password for ${email}. The link works once, for 15 minutes.`,
    cta: "Choose a new password",
  },
  noaccount: {
    subject: "No Dream account uses this address yet",
    title: "No account here yet",
    body: (email) =>
      `Someone entered ${email} on dream.inc. There's no account here yet. If that was you, create one in a minute.`,
    cta: "Create an account",
  },
};

export async function sendAccountLinkEmail(
  args: SendAccountLinkArgs,
): Promise<SendResult> {
  const copy = COPY[args.purpose];
  const event = args.eventName ? escapeHtml(args.eventName) : "an event";
  const context =
    args.eventName && args.purpose !== "noaccount"
      ? `<p style="margin:24px 0 0;font-size:13px;color:#857876;">You joined ${escapeHtml(
          args.eventName,
        )}${args.eventDate ? ` on ${escapeHtml(args.eventDate)}` : ""}.</p>`
      : "";

  const body = `
    <h1 style="margin:0 0 16px;font-size:24px;line-height:1.2;font-weight:600;color:#1B1517;">${copy.title}</h1>
    <p style="margin:0 0 24px;">${copy.body(escapeHtml(args.to), event)}</p>
    ${ctaButton(copy.cta, args.url, DREAM_ORANGE)}
    ${context}
    <p style="margin:24px 0 0;font-size:13px;color:#857876;">
      Didn't ask for this? You can ignore it. Nobody can sign in without this email.
    </p>
  `;

  const html = renderShell({
    body,
    logoUrl: null,
    accentColor: DREAM_ORANGE,
    minimal: true,
    preheader: copy.title,
  });

  return sendEmail({
    from: dreamSender(),
    to: args.to,
    subject: copy.subject,
    html,
    primaryUrl: args.url,
    tags: { purpose: `account_${args.purpose}` },
  });
}

export function joinUrl(email: string): string {
  return `${APP_URL}/join?email=${encodeURIComponent(email)}`;
}
