import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";

import { stripe } from "@/lib/clients/stripe";
import { eventsService } from "@/lib/services";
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
  let promoCodes;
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

  // Fetch the coupon details — try promotion.coupon first, then direct coupon field
  const rawCoupon = promo.promotion?.coupon ?? (promo as unknown as Record<string, unknown>).coupon;
  const couponId = typeof rawCoupon === "string" ? rawCoupon : rawCoupon && typeof rawCoupon === "object" && "id" in rawCoupon ? (rawCoupon as { id: string }).id : null;

  if (!couponId) {
    console.error("Could not extract coupon ID from promo:", JSON.stringify(promo));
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

  // Full-comp coupon → activate immediately and bypass Stripe payment.
  if (discountPercent >= 100) {
    const { error: activateError } = await eventsService.activateEvent(
      supabase,
      eventId,
    );
    if (activateError) {
      return NextResponse.json(
        { data: null, success: false, message: "Failed to activate event." },
        { status: 500 },
      );
    }
    return NextResponse.json({
      data: {
        discountPercent: 100,
        activated: true,
        message: "Coupon applied successfully. Your event is now live.",
      },
      success: true,
    });
  }

  // Partial discount → frontend re-creates a PaymentIntent at the reduced amount.
  return NextResponse.json({
    data: {
      discountPercent,
      activated: false,
      message: `Coupon applied — ${discountPercent}% off.`,
    },
    success: true,
  });
}
