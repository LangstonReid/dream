import type { SupabaseClient } from "@supabase/supabase-js";
import type Stripe from "stripe";

import { isEventOrganizer } from "@/lib/auth/event-access";
import { stripe } from "@/lib/clients/stripe";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Database } from "@/types/database";

export type ActivationCheck =
  | { ok: true; kind: "payment" | "setup"; intentId: string }
  | { ok: false; reason: string };

/**
 * The only way an event becomes active: a Stripe intent whose metadata names
 * this event, was created by an organizer of the event's organization, and has
 * succeeded. Whoever pays and whoever activates can be different organizers in
 * the same organization. A 100% coupon
 * produces a SetupIntent (card verified, nothing charged); anything else a
 * PaymentIntent. Both the client-triggered activate route and the webhook go
 * through here so neither can be tricked by a forged request.
 */
export async function verifyIntentForEvent(
  intentId: string,
  eventId: string,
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
  const payerId = intent.metadata?.organizerId;
  const { data: event } = await createAdminClient()
    .from("events")
    .select("organizer_id, organization_id")
    .eq("id", eventId)
    .maybeSingle();
  if (
    !payerId ||
    !event ||
    !(await isEventOrganizer(payerId, {
      organizerId: event.organizer_id,
      organizationId: event.organization_id,
    }))
  ) {
    return {
      ok: false,
      reason: "Intent does not belong to an organizer of this event",
    };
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
  return admin.from("events").update(patch).eq("id", eventId).select().single();
}
