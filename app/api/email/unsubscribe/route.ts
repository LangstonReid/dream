import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { limitRequest } from "@/lib/rate-limit";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * One-click opt-out (RFC 8058).
 *
 * GET  is the link in the email footer. It records the opt-out and shows a
 *      short confirmation page.
 * POST is what Gmail, Apple Mail and Outlook call when the reader presses
 *      their built-in unsubscribe button. Body is `List-Unsubscribe=One-Click`.
 *
 * The token is `event_attendees.unsubscribe_token`: random, per attendee row,
 * and never shown anywhere but this link. Opting out stops match, reminder,
 * follow-up and chat emails. Sign-in links still work because the attendee
 * asks for those explicitly.
 */

const querySchema = z.object({ u: z.string().uuid() });

async function optOut(token: string): Promise<boolean> {
  const admin = createAdminClient();
  const { data } = await admin
    .from("event_attendees")
    .update({ email_opt_out_at: new Date().toISOString() })
    .eq("unsubscribe_token", token)
    .is("email_opt_out_at", null)
    .select("id")
    .maybeSingle<{ id: string }>();
  if (data) return true;
  // Already opted out counts as success; an unknown token does not.
  const { data: existing } = await admin
    .from("event_attendees")
    .select("id")
    .eq("unsubscribe_token", token)
    .maybeSingle<{ id: string }>();
  return !!existing;
}

function page(title: string, body: string, status = 200): NextResponse {
  const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${title}</title>
<style>
  body{margin:0;background:#F9F6F1;color:#1B1517;font-family:"Instrument Sans",-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;}
  main{max-width:520px;margin:12vh auto;padding:0 24px;}
  h1{font-family:"Bodoni Moda",Georgia,serif;font-weight:500;font-size:32px;line-height:1.15;margin:0 0 16px;}
  p{font-size:16px;line-height:1.6;color:#4A3F42;margin:0 0 12px;}
</style></head><body><main><h1>${title}</h1>${body}</main></body></html>`;
  return new NextResponse(html, {
    status,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  const wait = await limitRequest(request, "email-unsubscribe", {
    perIp: [30, 60 * 60],
  });
  if (wait !== null) {
    return page(
      "Too many requests",
      "<p>Please try again in a few minutes.</p>",
      429,
    );
  }

  const parsed = querySchema.safeParse({
    u: request.nextUrl.searchParams.get("u"),
  });
  if (!parsed.success) {
    return page(
      "That link did not work",
      "<p>The link looks incomplete. Open the email again and use the link at the bottom.</p>",
      400,
    );
  }

  const ok = await optOut(parsed.data.u);
  if (!ok) {
    return page(
      "That link did not work",
      "<p>We could not find who this link belongs to. Open the email again and use the link at the bottom.</p>",
      404,
    );
  }
  return page(
    "You are unsubscribed",
    "<p>You will not get match, reminder or message emails from this event any more.</p><p>If you ask for a sign-in link, we will still send that one.</p>",
  );
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  const wait = await limitRequest(request, "email-unsubscribe", {
    perIp: [30, 60 * 60],
  });
  if (wait !== null) {
    return NextResponse.json({ success: false }, { status: 429 });
  }

  const parsed = querySchema.safeParse({
    u: request.nextUrl.searchParams.get("u"),
  });
  if (!parsed.success) {
    return NextResponse.json({ success: false }, { status: 400 });
  }
  const ok = await optOut(parsed.data.u);
  return NextResponse.json({ success: ok }, { status: ok ? 200 : 404 });
}
