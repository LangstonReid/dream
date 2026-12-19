import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { CONTACT_SIZES, CONTACT_TOPICS, contact } from "@/lib/copy/contact";
import { sendContactMessage } from "@/lib/email/send-contact";
import { limitRequest } from "@/lib/rate-limit";

const schema = z.object({
  topic: z.enum(CONTACT_TOPICS),
  name: z.string().trim().min(1).max(120),
  email: z.string().trim().toLowerCase().email().max(254),
  organization: z.string().trim().max(160).default(""),
  role: z.string().trim().max(120).default(""),
  size: z.union([z.enum(CONTACT_SIZES), z.literal("")]).default(""),
  message: z.string().trim().min(1).max(4000),
  page: z.string().trim().max(300).default(""),
  /** A field people never see. Anything in it means a bot filled the form. */
  website: z.string().max(0).optional(),
});

/**
 * The public contact form. No session: anyone may write to us. It sends one
 * email to the Dream inbox, tagged "[Dream inquiry]" in the subject, with the
 * sender as reply-to. Nothing is stored and nothing is sent to the sender, so
 * the form cannot be used to send mail to someone else.
 *
 * Rate limited: 5 messages an hour per IP and 3 an hour per email address.
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
  const parsed = schema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const field = issue?.path[0];
    // A filled hidden field: answer as if it worked and send nothing.
    if (field === "website")
      return NextResponse.json({ success: true, message: "Sent." });
    const message =
      field === "name"
        ? contact.errors.name
        : field === "email"
          ? contact.errors.email
          : field === "message"
            ? issue?.code === "too_big"
              ? contact.errors.tooLong
              : contact.errors.message
            : contact.errors.failed;
    return NextResponse.json(
      { success: false, message, field },
      { status: 400 },
    );
  }

  const wait = await limitRequest(request, "contact", {
    perIp: [5, 60 * 60],
    perKey: [parsed.data.email, 3, 60 * 60],
  });
  if (wait !== null) {
    return NextResponse.json(
      { success: false, message: contact.errors.rateLimited },
      { status: 429, headers: { "Retry-After": String(wait) } },
    );
  }

  const { website: _honeypot, ...fields } = parsed.data;
  const sent = await sendContactMessage(fields);
  if (!sent.success) {
    console.error("[contact] send failed", sent.errorCode, sent.error);
    return NextResponse.json(
      { success: false, message: contact.errors.failed },
      { status: 502 },
    );
  }
  return NextResponse.json({ success: true, message: "Sent." });
}
