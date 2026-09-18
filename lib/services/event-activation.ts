import type { SupabaseClient } from "@supabase/supabase-js";
import type Stripe from "stripe";

import { stripe } from "@/lib/clients/stripe";
import type { Database } from "@/types/database";

export type ActivationCheck =
  | { ok: true; kind: "payment" | "setup"; intentId: string }
  | { ok: false; reason: string };

/**
 * The only way an event becomes active: a Stripe intent whose metadata names
 * this event, belongs to this organizer, and has succeeded. A 100% coupon
 * produces a SetupIntent (card verified, nothing charged); anything else a
 * PaymentIntent. Both the client-triggered activate route and the webhook go
 * through here so neither can be tricked by a forged request.
 */
export async function verifyIntentForEvent(
  intentId: string,
  eventId: string,
  organizerId: string,
): Promise<ActivationCheck> {
  let intent: Stripe.PaymentIntent | Stripe.SetupIntent;
  let kind: "payment" | "setup";
  try {
    if (intentId.startsWith("seti_")) {
      intent = await stripe.setupIntents.retrieve(intentId);
      kind = "setup";
    } else if (intentId.startsWith("pi_")) {
      intent = await stripe.paymentIntents.retrieve(intentId);
      kind = "payment";
    } else {
      return { ok: false, reason: "Unrecognised intent id" };
    }
  } catch {
    return { ok: false, reason: "Intent not found" };
  }

  if (intent.status !== "succeeded") {
    return { ok: false, reason: `Intent status is ${intent.status}` };
  }
  if (intent.metadata?.eventId !== eventId) {
    return { ok: false, reason: "Intent does not belong to this event" };
  }
  if (intent.metadata?.organizerId !== organizerId) {
    return { ok: false, reason: "Intent does not belong to this organizer" };
  }
  if (kind === "setup" && intent.metadata?.discountPercent !== "100") {
    return { ok: false, reason: "Setup intent without a full discount" };
  }
  return { ok: true, kind, intentId };
}

export async function activateEventFromIntent(
  admin: SupabaseClient<Database>,
  eventId: string,
  check: Extract<ActivationCheck, { ok: true }>,
) {
  const patch =
    check.kind === "payment"
      ? {
          status: "active",
          payment_completed: true,
          stripe_payment_intent_id: check.intentId,
        }
      : {
          status: "active",
          payment_completed: true,
          stripe_setup_intent_id: check.intentId,
        };
  return admin
    .from("events")
    .update(patch)
    .eq("id", eventId)
    .select()
    .single();
}
