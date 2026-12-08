import { stripe } from "@/lib/clients/stripe";

export interface ResolvedCoupon {
  code: string;
  percentOff: number;
}

/**
 * Resolve a promotion code to a discount percent, server-side, against Stripe.
 * Returns null for unknown, inactive, or non-percent coupons. The browser
 * never gets to assert a discount; it only ever sends the code.
 */
export async function resolveCoupon(
  rawCode: string | null | undefined,
): Promise<ResolvedCoupon | null> {
  const code = rawCode?.trim().toUpperCase();
  if (!code) return null;

  const promoCodes = await stripe.promotionCodes.list({
    code,
    active: true,
    limit: 1,
  });
  const promo = promoCodes.data[0];
  if (!promo) return null;

  const rawCoupon =
    promo.promotion?.coupon ??
    (promo as unknown as Record<string, unknown>).coupon;
  const couponId =
    typeof rawCoupon === "string"
      ? rawCoupon
      : rawCoupon && typeof rawCoupon === "object" && "id" in rawCoupon
        ? (rawCoupon as { id: string }).id
        : null;
  if (!couponId) return null;

  const coupon = await stripe.coupons.retrieve(couponId);
  if (!coupon.valid || coupon.percent_off == null) return null;

  return { code, percentOff: Math.max(0, Math.min(100, coupon.percent_off)) };
}
