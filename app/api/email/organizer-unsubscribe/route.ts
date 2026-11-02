import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { ALL_OFF } from "@/lib/organizer/notification-prefs";
import { limitRequest } from "@/lib/rate-limit";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * One-click opt-out for organizer notifications (RFC 8058), mirroring the
 * attendee one.
 *
 * GET  is the link in the email footer. It turns every notification off and
 *      shows a short confirmation page.
 * POST is what Gmail, Apple Mail and Outlook call from their own unsubscribe
 *      button.
 *
 * The token is `users_profiles.notification_unsubscribe_token`: random, one per
 * organizer, never shown anywhere but this link. Sign-in and account emails are
 * not affected, and the organizer can turn any notification back on from
 * Account, Notifications.
 */

const querySchema = z.object({ u: z.string().uuid() });

async function optOut(token: string): Promise<boolean> {
  const { data } = await createAdminClient()
    .from("users_profiles")
    .update({ notification_prefs: ALL_OFF })
    .eq("notification_unsubscribe_token", token)
    .select("id")
    .maybeSingle();
  return data !== null;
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
  const wait = await limitRequest(request, "organizer-unsubscribe", {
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
  if (!parsed.success || !(await optOut(parsed.data.u))) {
    return page(
      "That link did not work",
      "<p>Open the email again and use the link at the bottom, or change your emails from your account.</p>",
      400,
    );
  }
  return page(
    "You are unsubscribed",
    "<p>You will not get event notification emails from Dream any more.</p><p>You can turn any of them back on from your account, under Notifications.</p>",
  );
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  const wait = await limitRequest(request, "organizer-unsubscribe", {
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
