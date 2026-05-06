import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";

import { eventsService } from "@/lib/services";
import { couponsService } from "@/lib/services/coupons.service";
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

/**
 * Coupon → discount percent map. Codes are matched case-insensitively in
 * couponsService. Add new codes here when launching new pricing experiments;
 * the database row also has to exist with `is_active = true` for validation
 * to succeed.
 */
const DISCOUNT_BY_CODE: Record<string, number> = {
  FIRSTDREAM: 100,
  EARLYACCESS: 85,
};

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

  const { data: coupon, error: couponError } =
    await couponsService.validateCoupon(supabase, code);
  if (couponError || !coupon) {
    return NextResponse.json(
      {
        data: null,
        success: false,
        message: "This coupon code is invalid or has expired.",
      },
      { status: 422 },
    );
  }

  const discountPercent = DISCOUNT_BY_CODE[coupon.code] ?? 0;

  // Full-comp coupon → activate immediately and bypass Stripe.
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
