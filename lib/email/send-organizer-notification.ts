/**
 * One template for every organizer notification. Dream-branded, with the
 * organizer's own opt-out in the footer and the one-click unsubscribe header
 * (CLAUDE.md, Email). Every dynamic string goes through escapeHtml.
 */

import { organizerEmails as copy } from "@/lib/copy/organizer-emails";

import { APP_URL, DREAM_ORANGE } from "./_brand";
import { ctaButton, escapeHtml, renderShell } from "./_layout";
import { dreamSender, type SendResult, sendEmail } from "./_transport";

export interface OrganizerNotificationContent {
  subject: string;
  preheader: string;
  heading: string;
  /** Plain text. Escaped when rendered. */
  paragraphs: string[];
  /** Plain-text list lines, such as one per event. Escaped when rendered. */
  lines?: string[];
  ctaLabel: string;
  ctaUrl: string;
}

/** Where an organizer chooses which of these emails they get. */
export const NOTIFICATION_SETTINGS_URL = `${APP_URL}/dashboard/account`;

export function organizerUnsubscribeUrl(token: string): string {
  return `${APP_URL}/api/email/organizer-unsubscribe?u=${encodeURIComponent(token)}`;
}

export function renderOrganizerNotification(
  content: OrganizerNotificationContent,
  unsubscribeUrl: string,
): string {
  const paragraphs = content.paragraphs
    .map((text) => `<p style="margin:0 0 16px;">${escapeHtml(text)}</p>`)
    .join("");
  const lines = content.lines?.length
    ? `<ul style="margin:0 0 16px;padding:0 0 0 20px;">${content.lines
        .map((line) => `<li style="margin:0 0 8px;">${escapeHtml(line)}</li>`)
        .join("")}</ul>`
    : "";
  const body = `
    <p style="margin:0 0 20px;font-size:20px;font-weight:700;">${escapeHtml(content.heading)}</p>
    ${paragraphs}
    ${lines}
    ${ctaButton(escapeHtml(content.ctaLabel), escapeHtml(content.ctaUrl), DREAM_ORANGE)}
  `;
  return renderShell({
    body,
    logoUrl: null,
    accentColor: DREAM_ORANGE,
    dreamHeader: true,
    preheader: escapeHtml(content.preheader),
    unsubscribeUrl,
    footerNote: copy.footerNote,
    manageUrl: NOTIFICATION_SETTINGS_URL,
    manageLabel: copy.manageLabel,
  });
}

export async function sendOrganizerNotification(args: {
  to: string;
  content: OrganizerNotificationContent;
  unsubscribeToken: string;
  tag: string;
}): Promise<SendResult> {
  const unsubscribeUrl = organizerUnsubscribeUrl(args.unsubscribeToken);
  try {
    return await sendEmail({
      from: dreamSender(),
      to: args.to,
      subject: args.content.subject,
      html: renderOrganizerNotification(args.content, unsubscribeUrl),
      primaryUrl: args.content.ctaUrl,
      unsubscribeUrl,
      tags: { type: args.tag },
    });
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Unknown error",
    };
  }
}
