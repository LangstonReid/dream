import { APP_URL, resolveBrand } from "./_brand";
import { ctaButton, escapeHtml, renderShell, signOff } from "./_layout";
import { eventSender, type SendResult, sendEmail } from "./_transport";
import { unsubscribeUrl } from "./unsubscribe";

interface CommonReminderArgs {
  /** event_attendees.unsubscribe_token of the recipient. */
  unsubscribeToken?: string | null;
  to: string;
  recipientFirstName: string;
  matchedFullName: string;
  eventName: string;
  eventId: string;
  token: string;
  organizerName: string;
  organizerLogoUrl: string | null;
  organizerAccentColor: string | null;
}

interface DreamerReminderArgs extends CommonReminderArgs {
  version: "dreamer";
  /** AI-phrased short phrase of what the dreamer wants. */
  dreamPhrase: string;
}

interface GiverReminderArgs extends CommonReminderArgs {
  version: "giver";
  /** AI-phrased short phrase of what the giver is supporting (the dreamer's goal). */
  giveOfferPhrase: string;
}

export type MatchReminderArgs = DreamerReminderArgs | GiverReminderArgs;

export async function sendMatchReminderEmail(
  args: MatchReminderArgs,
): Promise<SendResult> {
  const brand = resolveBrand({
    logoUrl: args.organizerLogoUrl,
    accentColor: args.organizerAccentColor,
    organizerName: args.organizerName,
  });

  const dashboardUrl = `${APP_URL}/event/${args.eventId}/dashboard?token=${args.token}`;

  const subject =
    args.version === "dreamer"
      ? `IMPORTANT: Your match is still waiting!`
      : `IMPORTANT: You've got a match!`;

  const body =
    args.version === "dreamer"
      ? renderDreamerBody(args, brand.accentColor, dashboardUrl)
      : renderGiverBody(args, brand.accentColor, dashboardUrl);

  const html = renderShell({
    unsubscribeUrl: unsubscribeUrl(args.unsubscribeToken),
    body,
    logoUrl: brand.logoUrl,
    accentColor: brand.accentColor,
    preheader:
      args.version === "dreamer"
        ? `${escapeHtml(args.matchedFullName)} is still ready to help.`
        : `${escapeHtml(args.matchedFullName)} is still actively waiting to hear from you.`,
  });

  try {
    const sent = await sendEmail({
      from: eventSender(args.eventName),
      unsubscribeUrl: unsubscribeUrl(args.unsubscribeToken),
      to: args.to,
      subject,
      html,
    });
    return sent;
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Unknown error",
    };
  }
}

function renderDreamerBody(
  args: DreamerReminderArgs,
  accentColor: string,
  dashboardUrl: string,
): string {
  return `
    <p style="margin:0 0 20px;">Hey ${escapeHtml(args.recipientFirstName)},</p>

    <p style="margin:0 0 20px;">
      You were matched within <strong>${escapeHtml(args.eventName)}</strong>'s exclusive opportunity network and haven't connected yet. <strong>${escapeHtml(args.matchedFullName)}</strong> is offering you ${escapeHtml(args.dreamPhrase)}. We remember this is exactly what you shared you want/need right now. They're still ready to help.
    </p>

    <p style="margin:0 0 20px;">
      They asked us to follow up with you directly. Don't leave this sitting here.
    </p>

    ${ctaButton("Connect With Your Match →", dashboardUrl, accentColor)}

    <p style="margin:24px 0 12px;font-weight:700;">Here's how to connect:</p>
    <ol style="margin:0 0 24px;padding-left:22px;line-height:1.8;">
      <li>Open your matches</li>
      <li>View all the people who've offered to support your goals and copy their email</li>
      <li>Send a time that works best for a brief chat. One email, one conversation… and you might finally get your dream off the ground.</li>
    </ol>

    ${signOff(args.organizerName, args.eventName)}
  `;
}

function renderGiverBody(
  args: GiverReminderArgs,
  accentColor: string,
  dashboardUrl: string,
): string {
  return `
    <p style="margin:0 0 20px;">Hey ${escapeHtml(args.recipientFirstName)},</p>

    <p style="margin:0 0 20px;">
      You were matched within <strong>${escapeHtml(args.eventName)}</strong>'s exclusive opportunity network and haven't connected yet. You offered something that directly supports <strong>${escapeHtml(args.matchedFullName)}</strong>'s dream of ${escapeHtml(args.giveOfferPhrase)}. They asked us to follow up with you directly.
    </p>

    <p style="margin:0 0 8px;">
      They're still actively waiting to hear from you.
    </p>
    <p style="margin:0 0 20px;">
      Don't leave them hanging please.
    </p>

    ${ctaButton("Connect With Your Match →", dashboardUrl, accentColor)}

    <p style="margin:24px 0 12px;font-weight:700;">Here's how to connect:</p>
    <ol style="margin:0 0 24px;padding-left:22px;line-height:1.8;">
      <li>Open your matches</li>
      <li>Find the person you were paired with and copy their email</li>
      <li>Send a time that works best for a brief chat.</li>
    </ol>

    <p style="margin:0 0 20px;">
      That's it. One email, one conversation, and you might just change someone's entire trajectory for the better.
    </p>

    ${signOff(args.organizerName, args.eventName)}
  `;
}
