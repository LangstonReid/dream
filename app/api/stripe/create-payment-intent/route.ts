import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";

import { stripe } from "@/lib/clients/stripe";
import { createClient } from "@/lib/supabase/server";
import { eventsService } from "@/lib/services";
import type { ApiResponse } from "@/types";

const FLAT_RATE_CENTS = 50000; // $500 flat — see V1 pricing spec.

interface CreatePaymentIntentBody {
  eventId: string;
  /** Discount percent already validated server-side via /api/coupons/validate. */
  discountPercent?: number;
}

interface CreatePaymentIntentResponse {
  clientSecret: string;
}

export async function POST(
  request: NextRequest,
): Promise<NextResponse<ApiResponse<CreatePaymentIntentResponse>>> {
  const supabase = createClient(cookies());

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json(
      {
        data: null,
        success: false,
        message: "Unauthorized",
      },
      { status: 401 },
    );
  }

  const { eventId, discountPercent } =
    (await request.json()) as CreatePaymentIntentBody;
  if (!eventId) {
    return NextResponse.json(
      {
        data: null,
        success: false,
        message: "eventId is required",
      },
      { status: 400 },
    );
  }

  // Verify event ownership
  const { data: event, error: fetchError } = await eventsService.getEvent(
    supabase,
    eventId,
  );
  if (fetchError || !event) {
    return NextResponse.json(
      {
        data: null,
        success: false,
        message: "Event not found",
      },
      { status: 404 },
    );
  }
  if (event.organizerId !== user.id) {
    return NextResponse.json(
      {
        data: null,
        success: false,
        message: "Forbidden",
      },
      { status: 403 },
    );
  }

  // Apply discount if provided. Clamp to a sane range so a buggy client can't
  // request a free or negative-amount intent. 100%-off flows skip Stripe entirely
  // via the coupon validate endpoint (which activates the event directly), so we
  // never expect to get here with `discountPercent === 100`.
  const safeDiscount = Math.max(
    0,
    Math.min(99, Math.floor(discountPercent ?? 0)),
  );
  const amount = Math.round(FLAT_RATE_CENTS * (1 - safeDiscount / 100));

  const paymentIntent = await stripe.paymentIntents.create({
    amount,
    currency: "usd",
    metadata: {
      eventId,
      organizerId: user.id,
      discountPercent: String(safeDiscount),
    },
    automatic_payment_methods: { enabled: true },
  });

  // Store payment intent id on the event for webhook reconciliation
  await eventsService.storePaymentIntentId(supabase, eventId, paymentIntent.id);

  return NextResponse.json({
    data: { clientSecret: paymentIntent.client_secret! },
    success: true,
  });
}
