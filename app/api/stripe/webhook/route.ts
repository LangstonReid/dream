import { cookies } from "next/headers";
import { type NextRequest, NextResponse } from "next/server";

import type Stripe from "stripe";

import { stripe } from "@/lib/clients/stripe";
import { activityLogService, eventsService } from "@/lib/services";
import { createClient } from "@/lib/supabase/server";
import { ACTIVITY_ACTIONS } from "@/types/entities";

const WEBHOOK_SECRET = process.env.STRIPE_WEBHOOK_SECRET ?? "";

/**
 * Stripe webhook endpoint.
 * Must be configured in Stripe Dashboard → Webhooks → endpoint URL: /api/stripe/webhook
 * Events to listen: payment_intent.succeeded, payment_intent.payment_failed
 *
 * NOTE: The Next.js body parser must be disabled for this route so that
 * we can read the raw body for signature verification. This is handled
 * automatically by the App Router (no bodyParser config needed).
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
    event = stripe.webhooks.constructEvent(rawBody, signature, WEBHOOK_SECRET);
  } catch (err) {
    console.error("Stripe webhook signature verification failed:", err);
    return NextResponse.json(
      { error: "Webhook signature verification failed" },
      { status: 400 },
    );
  }

  // Use a service-role equivalent, the webhook runs outside user session
  // We use the anon client here; RLS bypass requires service role key for production.
  // For now, use server client with auth.admin capabilities via Supabase service key.
  const supabase = createClient(cookies());

  if (event.type === "payment_intent.succeeded") {
    const paymentIntent = event.data.object as Stripe.PaymentIntent;
    const eventId = paymentIntent.metadata?.eventId;

    if (eventId) {
      const { data: activated, error } = await eventsService.activateEvent(
        supabase,
        eventId,
      );
      if (error || !activated) {
        console.error(`Failed to activate event ${eventId}:`, error);
        return NextResponse.json(
          { error: "Failed to activate event" },
          { status: 500 },
        );
      }
      console.log(`Event ${eventId} activated via Stripe webhook`);

      // Activity log under the event's own organizer (the webhook runs
      // outside any user session, so we attribute the audit row to the
      // organizer who created the event in the first place).
      await activityLogService.logActivity(supabase, {
        eventId,
        userId: activated.organizerId,
        action: ACTIVITY_ACTIONS.EVENT_ACTIVATED,
        metadata: {
          source: "stripe_webhook",
          paymentIntentId: paymentIntent.id,
        },
      });
    }
  }

  if (event.type === "payment_intent.payment_failed") {
    const paymentIntent = event.data.object as Stripe.PaymentIntent;
    const eventId = paymentIntent.metadata?.eventId;
    // Event stays in draft, log for observability
    console.log(`Payment failed for event ${eventId}. Event remains draft.`);
  }

  return NextResponse.json({ received: true });
}
