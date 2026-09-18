import Stripe from "stripe";

import { stripeEnv } from "@/lib/constants/env";

export const stripe = new Stripe(stripeEnv().STRIPE_SECRET_KEY, {
  // @ts-expect-error Stripe version typings might not match
  apiVersion: "2025-05-28.basil",
  typescript: true,
});
