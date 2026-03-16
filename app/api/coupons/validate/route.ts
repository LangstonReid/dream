import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";

import { createClient } from "@/lib/supabase/server";
import { couponsService } from "@/lib/services/supabase/coupons.service";
import { eventsService } from "@/lib/services/supabase";
import type { ApiResponse } from "@/types";

interface CouponValidateBody {
  code: string;
  eventId: string;
}

interface CouponValidateResponse {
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
      {
        data: null as unknown as CouponValidateResponse,
        success: false,
        message: "Unauthorized",
      },
      { status: 401 },
    );
  }

  const body = (await request.json()) as CouponValidateBody;
  const { code, eventId } = body;

  if (!code || !eventId) {
    return NextResponse.json(
      {
        data: null as unknown as CouponValidateResponse,
        success: false,
        message: "code and eventId are required",
      },
      { status: 400 },
    );
  }

  // Validate the coupon
  const { data: coupon, error: couponError } =
    await couponsService.validateCoupon(supabase, code);
  if (couponError || !coupon) {
    return NextResponse.json(
      {
        data: null as unknown as CouponValidateResponse,
        success: false,
        message: "This coupon code is invalid or has expired.",
      },
      { status: 422 },
    );
  }

  // Activate the event
  const { error: activateError } = await eventsService.activateEvent(
    supabase,
    eventId,
  );
  if (activateError) {
    return NextResponse.json(
      {
        data: null as unknown as CouponValidateResponse,
        success: false,
        message: "Failed to activate event.",
      },
      { status: 500 },
    );
  }

  return NextResponse.json({
    data: { message: "Coupon applied successfully. Your event is now live." },
    success: true,
  });
}
