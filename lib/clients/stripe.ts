import Stripe from "stripe";

import { env } from "@/lib/constants/env";

export const stripe = new Stripe(env.STRIPE_SECRET_KEY, {
  // @ts-expect-error Stripe version typings might not match
  apiVersion: "2025-05-28.basil",
  typescript: true,
});
