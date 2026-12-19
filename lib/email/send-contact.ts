import { type ContactTopic, contact } from "@/lib/copy/contact";
import { escapeHtml, renderShell } from "./_layout";
import { dreamSender, type SendResult, sendEmail } from "./_transport";

export interface ContactMessage {
  topic: ContactTopic;
  name: string;
  email: string;
  organization: string;
  role: string;
  size: string;
  message: string;
  /** The page the form was sent from, if the browser said. */
  page: string;
}

/** Where contact messages go. Override with CONTACT_INBOX. */
export function contactInbox(): string {
  return process.env.CONTACT_INBOX?.trim() || "hello@dream.inc";
}

/** The notification body: every field, escaped, then the message itself. */
export function contactEmailHtml(m: ContactMessage): string {
  const f = contact.email.fields;
  const rows: Array<[string, string]> = [
    [f.topic, contact.topics[m.topic]],
    [f.name, m.name],
    [f.email, m.email],
    [f.organization, m.organization],
    [f.role, m.role],
    [f.size, m.size],
    [f.page, m.page],
  ];
  const table = rows
    .filter(([, value]) => value)
    .map(
      ([label, value]) =>
        `<tr><td style="padding:6px 16px 6px 0;color:#857876;font-size:13px;white-space:nowrap;vertical-align:top;">${escapeHtml(label)}</td><td style="padding:6px 0;font-size:14px;color:#1b1517;">${escapeHtml(value)}</td></tr>`,
    )
    .join("");
  const body = `
    <p style="margin:0 0 16px;font-size:16px;font-weight:600;">${escapeHtml(contact.email.heading)}</p>
    <table cellpadding="0" cellspacing="0" role="presentation" style="margin:0 0 20px;">${table}</table>
    <div style="margin:0 0 20px;padding:16px;background:#f9f6f1;border:1px solid #ddd3cc;white-space:pre-wrap;font-size:15px;line-height:1.55;color:#1b1517;">${escapeHtml(m.message)}</div>
    <p style="margin:0;color:#857876;font-size:13px;">${escapeHtml(contact.email.replyNote)}</p>
  `;
  return renderShell({
    body,
    logoUrl: null,
    accentColor: "#5B3BE8",
    minimal: true,
    preheader: escapeHtml(m.message.slice(0, 120)),
  });
}

export function sendContactMessage(m: ContactMessage): Promise<SendResult> {
  return sendEmail({
    from: dreamSender(),
    to: contactInbox(),
    replyTo: m.email,
    subject: contact.email.subject(m.topic, m.name, m.organization),
    html: contactEmailHtml(m),
    tags: { kind: "contact", topic: m.topic },
  });
}
