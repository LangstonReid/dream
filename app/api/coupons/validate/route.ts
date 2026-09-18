import { cookies } from "next/headers";
import { type NextRequest, NextResponse } from "next/server";

import { stripe } from "@/lib/clients/stripe";
import { createClient } from "@/lib/supabase/server";
import type { ApiResponse } from "@/types";

interface CouponValidateBody {
  code: string;
  eventId: string;
}

interface CouponValidateResponse {
  /** Discount percent in [0, 100]. 100 means the event was activated server-side. */
  discountPercent: number;
  /** True when the event was already activated (full-comp coupon). */
  activated: boolean;
  message: string;
}

export async function POST(
  request: NextRequest,
): Promise<NextResponse<ApiResponse<CouponValidateResponse>>> {
  const supabase = createClient(cookies());

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json(
      { data: null, success: false, message: "Unauthorized" },
      { status: 401 },
    );
  }

  const body = (await request.json()) as CouponValidateBody;
  const { code, eventId } = body;

  if (!code || !eventId) {
    return NextResponse.json(
      {
        data: null,
        success: false,
        message: "code and eventId are required",
      },
      { status: 400 },
    );
  }

  // Validate the promotion code against Stripe
  let promoCodes: Awaited<ReturnType<typeof stripe.promotionCodes.list>>;
  try {
    promoCodes = await stripe.promotionCodes.list({
      code,
      active: true,
      limit: 1,
    });
  } catch (err) {
    console.error("Stripe promotionCodes.list error:", err);
    return NextResponse.json(
      {
        data: null,
        success: false,
        message: "Failed to validate coupon. Please try again.",
      },
      { status: 500 },
    );
  }

  const promo = promoCodes.data[0];
  if (!promo) {
    return NextResponse.json(
      {
        data: null,
        success: false,
        message: "This coupon code is invalid or has expired.",
      },
      { status: 422 },
    );
  }

  // Fetch the coupon details, try promotion.coupon first, then direct coupon field
  const rawCoupon =
    promo.promotion?.coupon ??
    (promo as unknown as Record<string, unknown>).coupon;
  const couponId =
    typeof rawCoupon === "string"
      ? rawCoupon
      : rawCoupon && typeof rawCoupon === "object" && "id" in rawCoupon
        ? (rawCoupon as { id: string }).id
        : null;

  if (!couponId) {
    console.error(
      "Could not extract coupon ID from promo:",
      JSON.stringify(promo),
    );
    return NextResponse.json(
      {
        data: null,
        success: false,
        message: "This coupon code is invalid or has expired.",
      },
      { status: 422 },
    );
  }

  const coupon = await stripe.coupons.retrieve(couponId);
  const discountPercent = coupon.percent_off ?? 0;

  // Return the discount, frontend handles both 100% (SetupIntent) and partial
  // (PaymentIntent) flows. Event activation happens after card validation.
  const message =
    discountPercent >= 100
      ? "Coupon applied, 100% off. Please add a card to verify."
      : `Coupon applied, ${discountPercent}% off.`;

  return NextResponse.json({
    data: {
      discountPercent,
      activated: false,
      message,
    },
    success: true,
  });
}
