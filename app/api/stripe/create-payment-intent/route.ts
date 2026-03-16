import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";

import { stripe } from "@/lib/clients/stripe";
import { createClient } from "@/lib/supabase/server";
import { eventsService } from "@/lib/services/supabase";
import type { ApiResponse } from "@/types";

const PLATFORM_FEE_CENTS = 4900; // $49.00 — adjust as needed

interface CreatePaymentIntentBody {
  eventId: string;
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
        data: null as unknown as CreatePaymentIntentResponse,
        success: false,
        message: "Unauthorized",
      },
      { status: 401 },
    );
  }

  const { eventId } = (await request.json()) as CreatePaymentIntentBody;
  if (!eventId) {
    return NextResponse.json(
      {
        data: null as unknown as CreatePaymentIntentResponse,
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
        data: null as unknown as CreatePaymentIntentResponse,
        success: false,
        message: "Event not found",
      },
      { status: 404 },
    );
  }
  if (event.organizerId !== user.id) {
    return NextResponse.json(
      {
        data: null as unknown as CreatePaymentIntentResponse,
        success: false,
        message: "Forbidden",
      },
      { status: 403 },
    );
  }

  // Create Stripe PaymentIntent
  const paymentIntent = await stripe.paymentIntents.create({
    amount: PLATFORM_FEE_CENTS,
    currency: "usd",
    metadata: { eventId, organizerId: user.id },
    automatic_payment_methods: { enabled: true },
  });

  // Store payment intent id on the event for webhook reconciliation
  await eventsService.storePaymentIntentId(supabase, eventId, paymentIntent.id);

  return NextResponse.json({
    data: { clientSecret: paymentIntent.client_secret! },
    success: true,
  });
}
