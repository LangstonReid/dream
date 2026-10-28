import { type NextRequest, NextResponse } from "next/server";
import { Resend } from "resend";
import { emailEnv } from "@/lib/constants/env";
import { escapeLikePattern } from "@/lib/sql-like";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Resend delivery webhook.
 *
 * Configure in Resend: endpoint /api/email/resend-webhook, events
 * email.bounced, email.complained, email.delivered, email.failed. Put the
 * endpoint's signing secret in RESEND_WEBHOOK_SECRET.
 *
 * A hard bounce or a spam complaint marks every attendee row with that
 * address as bounced, which stops all further email to it. Delivery and
 * failure events update the matching email_log row by provider message id.
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
  const secret = emailEnv().RESEND_WEBHOOK_SECRET;
  if (!secret) {
    return NextResponse.json(
      { error: "RESEND_WEBHOOK_SECRET is not set" },
      { status: 503 },
    );
  }

  const payload = await request.text();
  const id = request.headers.get("svix-id");
  const timestamp = request.headers.get("svix-timestamp");
  const signature = request.headers.get("svix-signature");
  if (!id || !timestamp || !signature) {
    return NextResponse.json({ error: "Missing signature" }, { status: 400 });
  }

  let event: ReturnType<Resend["webhooks"]["verify"]>;
  try {
    event = new Resend(emailEnv().RESEND_API_KEY).webhooks.verify({
      payload,
      headers: { id, timestamp, signature },
      webhookSecret: secret,
    });
  } catch (err) {
    console.error("Resend webhook signature verification failed:", err);
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  const admin = createAdminClient();

  switch (event.type) {
    case "email.bounced":
    case "email.complained": {
      const bounce =
        event.type === "email.bounced" ? event.data.bounce : undefined;
      // Soft bounces (mailbox full, greylisting) are transient. Only a hard
      // bounce or a complaint suppresses the address for good.
      const permanent =
        event.type === "email.complained" ||
        !bounce ||
        bounce.type.toLowerCase() === "permanent";
      if (!permanent) break;

      const addresses = event.data.to.map((a) => a.toLowerCase());
      const now = new Date().toISOString();
      for (const address of addresses) {
        await admin
          .from("event_attendees")
          .update({ email_bounced_at: now })
          .ilike("email", escapeLikePattern(address))
          .is("email_bounced_at", null);
        await admin
          .from("event_attendees")
          .update({ email_bounced_at: now })
          .ilike("notification_email", escapeLikePattern(address))
          .is("email_bounced_at", null);
      }
      await admin
        .from("email_log")
        .update({
          status: event.type === "email.bounced" ? "bounced" : "complained",
          error: bounce?.message ?? null,
        })
        .eq("provider_message_id", event.data.email_id);
      break;
    }
    case "email.delivered": {
      await admin
        .from("email_log")
        .update({ status: "delivered" })
        .eq("provider_message_id", event.data.email_id)
        .eq("status", "sent");
      break;
    }
    case "email.failed": {
      await admin
        .from("email_log")
        .update({ status: "failed", error: "Provider reported failure" })
        .eq("provider_message_id", event.data.email_id);
      break;
    }
    default:
      break;
  }

  return NextResponse.json({ received: true });
}
