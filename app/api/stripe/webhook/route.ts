import { type NextRequest, NextResponse } from "next/server";
import type Stripe from "stripe";
import { isEventOrganizer } from "@/lib/auth/event-access";
import { stripe } from "@/lib/clients/stripe";
import { stripeEnv } from "@/lib/constants/env";
import { activityLogService } from "@/lib/services";
import {
  activateEventFromIntent,
  verifyIntentForEvent,
} from "@/lib/services/event-activation";
import { createAdminClient } from "@/lib/supabase/admin";
import { ACTIVITY_ACTIONS } from "@/types/entities";

/**
 * Stripe webhook. Configure in Stripe: endpoint /api/stripe/webhook, events
 * payment_intent.succeeded, setup_intent.succeeded, payment_intent.payment_failed.
 *
 * Runs with the admin client: there is no user session here, and the previous
 * cookie client was blocked by RLS on every call, returning 500 to Stripe.
 * This is the authoritative activation path; the client-triggered activate
 * route is the fast path for the same check.
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
  const rawBody = await request.text();
  const signature = request.headers.get("stripe-signature");
  if (!signature) {
    return NextResponse.json(
      { error: "Missing Stripe signature" },
      { status: 400 },
    );
  }

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(
      rawBody,
      signature,
      stripeEnv().STRIPE_WEBHOOK_SECRET,
    );
  } catch (err) {
    console.error("Stripe webhook signature verification failed:", err);
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  if (
    event.type === "payment_intent.succeeded" ||
    event.type === "setup_intent.succeeded"
  ) {
    const intent = event.data.object as
      | Stripe.PaymentIntent
      | Stripe.SetupIntent;
    const eventId = intent.metadata?.eventId;
    const organizerId = intent.metadata?.organizerId;
    if (!eventId || !organizerId) {
      return NextResponse.json({
        received: true,
        ignored: "no event metadata",
      });
    }

    const admin = createAdminClient();
    const { data: existing } = await admin
      .from("events")
      .select("id, status, organizer_id, organization_id")
      .eq("id", eventId)
      .maybeSingle();
    if (!existing)
      return NextResponse.json({ received: true, ignored: "unknown event" });
    if (
      !(await isEventOrganizer(organizerId, {
        organizerId: existing.organizer_id,
        organizationId: existing.organization_id,
      }))
    ) {
      console.error(`Webhook organizer mismatch for event ${eventId}`);
      return NextResponse.json({
        received: true,
        ignored: "organizer mismatch",
      });
    }
    if (existing.status === "active") {
      return NextResponse.json({ received: true, ignored: "already active" });
    }

    const check = await verifyIntentForEvent(intent.id, eventId);
    if (!check.ok) {
      console.error(
        `Webhook refused activation for ${eventId}: ${check.reason}`,
      );
      return NextResponse.json({ received: true, ignored: check.reason });
    }

    const { error } = await activateEventFromIntent(admin, eventId, check);
    if (error) {
      console.error(`Failed to activate event ${eventId}:`, error.message);
      return NextResponse.json(
        { error: "Failed to activate event" },
        { status: 500 },
      );
    }

    await activityLogService.logActivity(admin, {
      eventId,
      userId: organizerId,
      action: ACTIVITY_ACTIONS.EVENT_ACTIVATED,
      metadata: {
        source: "stripe_webhook",
        intentId: intent.id,
        kind: check.kind,
      },
    });
  }

  if (event.type === "payment_intent.payment_failed") {
    const intent = event.data.object as Stripe.PaymentIntent;
    console.log(
      `Payment failed for event ${intent.metadata?.eventId}. Event remains draft.`,
    );
  }

  return NextResponse.json({ received: true });
}
