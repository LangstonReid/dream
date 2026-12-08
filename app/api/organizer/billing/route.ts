import { NextResponse } from "next/server";

import { requireOrganizerAccount } from "@/lib/auth";
import { EVENT_PRICE_CENTS } from "@/lib/constants/billing";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Plan and billing for the organizer's organization: the flat charge per event
 * and what each event has paid. Read only. The only date shown is when the
 * event was created (SRS FR-EVT-3).
 */

export type EventPayment = "paid" | "free" | "unpaid";

export interface OrganizationBilling {
  organizationName: string | null;
  eventPriceCents: number;
  events: Array<{
    id: string;
    name: string;
    createdAt: string;
    payment: EventPayment;
  }>;
}

export async function GET(): Promise<NextResponse> {
  const auth = await requireOrganizerAccount();
  if (!auth.ok) return auth.response;

  const admin = createAdminClient();
  const [org, events] = await Promise.all([
    auth.organizationId
      ? admin
          .from("organizations")
          .select("name")
          .eq("id", auth.organizationId)
          .maybeSingle()
      : Promise.resolve({ data: null }),
    auth.organizationId
      ? admin
          .from("events")
          .select(
            "id, name, created_at, payment_completed, stripe_setup_intent_id",
          )
          .eq("organization_id", auth.organizationId)
          .order("created_at", { ascending: false })
      : Promise.resolve({ data: [] }),
  ]);

  const data: OrganizationBilling = {
    organizationName: org.data?.name ?? null,
    eventPriceCents: EVENT_PRICE_CENTS,
    events: (events.data ?? []).map((e) => ({
      id: e.id,
      name: e.name,
      createdAt: e.created_at,
      // A setup intent means a full discount: the card was verified, nothing
      // was charged.
      payment: !e.payment_completed
        ? "unpaid"
        : e.stripe_setup_intent_id
          ? "free"
          : "paid",
    })),
  };
  return NextResponse.json({ data, success: true });
}
