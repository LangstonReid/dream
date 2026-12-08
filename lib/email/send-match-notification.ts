import { APP_URL, resolveBrand } from "./_brand";
import {
  ctaButton,
  emailAvatar,
  escapeHtml,
  renderShell,
  signOff,
} from "./_layout";
import { eventSender, type SendResult, sendEmail } from "./_transport";
import { unsubscribeUrl } from "./unsubscribe";

interface CommonArgs {
  /** event_attendees.unsubscribe_token of the recipient. */
  unsubscribeToken?: string | null;
  to: string;
  recipientFirstName: string;
  matchedFullName: string;
  matchedFirstName: string;
  matchedOccupation: string;
  /** Photo URL for the matched person, or null for initials avatar fallback. */
  matchedPhotoUrl: string | null;
  eventName: string;
  eventId: string;
  token: string;
  organizerName: string;
  organizerLogoUrl: string | null;
  organizerAccentColor: string | null;
}

function lockup(args: CommonArgs): string {
  return `
    <table cellpadding="0" cellspacing="0" role="presentation" style="margin:8px 0 24px;">
      <tr>
        <td style="padding-right:14px;vertical-align:middle;">
          ${emailAvatar({ fullName: args.matchedFullName, photoUrl: args.matchedPhotoUrl })}
        </td>
        <td style="vertical-align:middle;">
          <p style="margin:0;font-size:11px;font-weight:700;letter-spacing:0.12em;color:#888888;text-transform:uppercase;">Your match</p>
          <p style="margin:4px 0 0;font-size:17px;font-weight:700;color:#0b0b0b;line-height:1.2;">${escapeHtml(args.matchedFullName)}</p>
          <p style="margin:2px 0 0;font-size:13px;color:#666666;line-height:1.4;">${args.matchedOccupation || ""}</p>
        </td>
      </tr>
    </table>`;
}

export interface DreamerArgs extends CommonArgs {
  version: "dreamer";
  /** AI-phrased one-sentence Dream of the recipient (the dreamer). */
  dreamPhrase: string;
  /** AI-phrased one-sentence Give the matched person (giver) is offering, framed for the dreamer. */
  giveOfferPhrase: string;
}

export interface GiverArgs extends CommonArgs {
  version: "giver";
  /** AI-phrased one-sentence Give of the recipient (the giver). */
  givePhrase: string;
  /** AI-phrased one-sentence Dream of the matched person, framed for the giver. */
  dreamGoalPhrase: string;
}

export type MatchNotificationArgs = DreamerArgs | GiverArgs;

export interface ConsolidatedMatchReason {
  dreamText: string;
  giveText: string;
}

export interface ConsolidatedMatchNotificationArgs extends CommonArgs {
  version: "dreamer" | "giver";
  reasons: ConsolidatedMatchReason[];
}

export async function sendMatchNotificationEmail(
  args: MatchNotificationArgs,
): Promise<SendResult> {
  const brand = resolveBrand({
    logoUrl: args.organizerLogoUrl,
    accentColor: args.organizerAccentColor,
    organizerName: args.organizerName,
  });

  const dashboardUrl = `${APP_URL}/event/${args.eventId}/dashboard?token=${args.token}`;

  const subject =
    args.version === "dreamer"
      ? `${args.recipientFirstName}, You have a match!`
      : `Someone picked you! They'd really appreciate what you're offering.`;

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
        ? `${escapeHtml(args.matchedFirstName)} wants to help with the dream you shared.`
        : `${escapeHtml(args.matchedFirstName)} is hoping you can support their dream.`,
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

export async function sendConsolidatedMatchNotificationEmail(
  args: ConsolidatedMatchNotificationArgs,
): Promise<SendResult> {
  const brand = resolveBrand({
    logoUrl: args.organizerLogoUrl,
    accentColor: args.organizerAccentColor,
    organizerName: args.organizerName,
  });

  const dashboardUrl = `${APP_URL}/event/${args.eventId}/dashboard?token=${args.token}`;
  const reasonCount = args.reasons.length;
  const subject =
    args.version === "dreamer"
      ? `${args.recipientFirstName}, you have a match with ${args.matchedFirstName}`
      : `${args.matchedFirstName} picked ${reasonCount} things you can help with`;

  const body =
    args.version === "dreamer"
      ? renderConsolidatedDreamerBody(args, brand.accentColor, dashboardUrl)
      : renderConsolidatedGiverBody(args, brand.accentColor, dashboardUrl);

  const html = renderShell({
    unsubscribeUrl: unsubscribeUrl(args.unsubscribeToken),
    body,
    logoUrl: brand.logoUrl,
    accentColor: brand.accentColor,
    preheader:
      args.version === "dreamer"
        ? `${escapeHtml(args.matchedFirstName)} can help with ${reasonCount} things you shared.`
        : `${escapeHtml(args.matchedFirstName)} is hoping you can support ${reasonCount} things they shared.`,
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
  args: DreamerArgs,
  accentColor: string,
  dashboardUrl: string,
): string {
  return `
    <p style="margin:0 0 12px;">Hey ${escapeHtml(args.recipientFirstName)},</p>

    ${lockup(args)}

    <p style="margin:0 0 20px;">
      <strong>${escapeHtml(args.matchedFullName)}</strong> also came to ${escapeHtml(args.eventName)} and is offering to help you with the specific dream you shared recently. You mentioned you're looking for ${escapeHtml(args.dreamPhrase)}. ${escapeHtml(args.matchedFirstName)} is a ${escapeHtml(args.matchedOccupation)} and wanted our help reaching out in order to offer you ${escapeHtml(args.giveOfferPhrase)}. They asked us to help connect you both this/next week for a brief call at a time that works best for you.
    </p>

    <p style="margin:24px 0 12px;font-weight:700;">Here's how to connect:</p>
    <ol style="margin:0 0 24px;padding-left:22px;line-height:1.8;">
      <li>Open your matches below within ${escapeHtml(args.eventName)}'s exclusive opportunity network</li>
      <li>Find the members actively waiting to support you with the goals you shared and copy their email</li>
      <li>Reach out with a time that works this/next week to connect.</li>
    </ol>

    <p style="margin:0 0 12px;">
      That's it. One email, one conversation to get y'all started.
    </p>

    ${ctaButton(`Meet ${escapeHtml(args.matchedFirstName)} →`, dashboardUrl, accentColor)}

    ${signOff(args.organizerName, args.eventName)}
  `;
}

function renderGiverBody(
  args: GiverArgs,
  accentColor: string,
  dashboardUrl: string,
): string {
  return `
    <p style="margin:0 0 12px;">Hey ${escapeHtml(args.recipientFirstName)},</p>

    ${lockup(args)}

    <p style="margin:0 0 20px;">
      <strong>${escapeHtml(args.matchedFullName)}</strong> also came to ${escapeHtml(args.eventName)} and is looking for your support with something you mentioned you can help with. You recently shared that you can offer ${escapeHtml(args.givePhrase)}. ${escapeHtml(args.matchedFirstName)} is a ${escapeHtml(args.matchedOccupation)} and we thought you'd be the perfect person to support them. Their goal is ${escapeHtml(args.dreamGoalPhrase)}. They asked us to help connect you both this/next week for a brief call at a time that works best for you.
    </p>

    <p style="margin:24px 0 12px;font-weight:700;">Here's how to connect:</p>
    <ol style="margin:0 0 24px;padding-left:22px;line-height:1.8;">
      <li>Open our exclusive opportunity network</li>
      <li>Find the matches you've been paired with and copy their email</li>
      <li>Reach out to schedule a time that works for you this/next week.</li>
    </ol>

    <p style="margin:0 0 12px;">
      That's it. One email, one conversation, and change someone's trajectory for the better.
    </p>

    ${ctaButton(`Meet ${escapeHtml(args.matchedFirstName)} →`, dashboardUrl, accentColor)}

    ${signOff(args.organizerName, args.eventName)}
  `;
}

function renderReasonList(
  reasons: ConsolidatedMatchReason[],
  labels: { give: string; dream: string },
): string {
  return reasons
    .map(
      (reason, index) => `
        <div style="margin:${index === 0 ? "0" : "14px"} 0 0;padding:14px;border:1px solid #eeeeee;border-radius:12px;background:#fffaf6;">
          ${
            reasons.length > 1
              ? `<p style="margin:0 0 10px;font-size:11px;font-weight:700;letter-spacing:0.1em;color:#f97316;text-transform:uppercase;">Reason ${index + 1}</p>`
              : ""
          }
          <p style="margin:0 0 6px;font-size:11px;font-weight:700;letter-spacing:0.1em;color:#999999;text-transform:uppercase;">${escapeHtml(labels.give)}</p>
          <p style="margin:0 0 14px;color:#222222;line-height:1.55;">${escapeHtml(reason.giveText)}</p>
          <p style="margin:0 0 6px;font-size:11px;font-weight:700;letter-spacing:0.1em;color:#999999;text-transform:uppercase;">${escapeHtml(labels.dream)}</p>
          <p style="margin:0;color:#222222;line-height:1.55;">${escapeHtml(reason.dreamText)}</p>
        </div>
      `,
    )
    .join("");
}

function renderConsolidatedDreamerBody(
  args: ConsolidatedMatchNotificationArgs,
  accentColor: string,
  dashboardUrl: string,
): string {
  return `
    <p style="margin:0 0 12px;">Hey ${escapeHtml(args.recipientFirstName)},</p>

    ${lockup(args)}

    <p style="margin:0 0 18px;">
      <strong>${escapeHtml(args.matchedFullName)}</strong> also came to ${escapeHtml(args.eventName)} and can help with a few specific things you shared.
    </p>

    ${renderReasonList(args.reasons, {
      give: "Their Give",
      dream: "Your Dream",
    })}

    <p style="margin:24px 0 12px;font-weight:700;">Here's how to connect:</p>
    <ol style="margin:0 0 24px;padding-left:22px;line-height:1.8;">
      <li>Open your matches below within ${escapeHtml(args.eventName)}'s exclusive opportunity network</li>
      <li>Find ${escapeHtml(args.matchedFirstName)} and copy their email</li>
      <li>Reach out with a time that works this/next week to connect.</li>
    </ol>

    ${ctaButton(`Meet ${escapeHtml(args.matchedFirstName)} →`, dashboardUrl, accentColor)}

    ${signOff(args.organizerName, args.eventName)}
  `;
}

function renderConsolidatedGiverBody(
  args: ConsolidatedMatchNotificationArgs,
  accentColor: string,
  dashboardUrl: string,
): string {
  return `
    <p style="margin:0 0 12px;">Hey ${escapeHtml(args.recipientFirstName)},</p>

    ${lockup(args)}

    <p style="margin:0 0 18px;">
      <strong>${escapeHtml(args.matchedFullName)}</strong> also came to ${escapeHtml(args.eventName)} and is looking for your support with a few things you mentioned you can help with.
    </p>

    ${renderReasonList(args.reasons, {
      give: "Your Give",
      dream: "Their Dream",
    })}

    <p style="margin:24px 0 12px;font-weight:700;">Here's how to connect:</p>
    <ol style="margin:0 0 24px;padding-left:22px;line-height:1.8;">
      <li>Open our exclusive opportunity network</li>
      <li>Find ${escapeHtml(args.matchedFirstName)} and copy their email</li>
      <li>Reach out to schedule a time that works for you this/next week.</li>
    </ol>

    ${ctaButton(`Meet ${escapeHtml(args.matchedFirstName)} →`, dashboardUrl, accentColor)}

    ${signOff(args.organizerName, args.eventName)}
  `;
}
