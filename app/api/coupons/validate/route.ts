import { cookies } from "next/headers";
import { type NextRequest, NextResponse } from "next/server";

import { resolveCoupon } from "@/lib/services/coupons.service";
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

  const resolved = await resolveCoupon(code);
  if (!resolved) {
    return NextResponse.json(
      {
        data: null,
        success: false,
        message: "This coupon code is invalid or has expired.",
      },
      { status: 422 },
    );
  }
  const discountPercent = resolved.percentOff;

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
