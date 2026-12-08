import Stripe from "stripe";

import { stripeEnv } from "@/lib/constants/env";

let client: Stripe | undefined;

/**
 * The one Stripe client for the whole app.
 *
 * Lazy so that importing this module never throws at build or boot when the
 * keys are absent. `next build` collects page data for every route, and a
 * module-level `new Stripe(...)` made the whole build fail without secrets.
 */
export function getStripe(): Stripe {
  if (!client) {
    client = new Stripe(stripeEnv().STRIPE_SECRET_KEY, {
      // @ts-expect-error Stripe version typings might not match
      apiVersion: "2025-05-28.basil",
      typescript: true,
    });
  }
  return client;
}

/**
 * Compatibility export. Resolves the client on first property access so
 * existing `stripe.paymentIntents.create(...)` call sites keep working.
 */
export const stripe: Stripe = new Proxy({} as Stripe, {
  get(_target, prop, receiver) {
    const real = getStripe();
    const value = Reflect.get(real, prop, receiver);
    return typeof value === "function" ? value.bind(real) : value;
  },
});
