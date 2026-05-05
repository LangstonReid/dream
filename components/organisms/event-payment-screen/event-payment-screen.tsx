"use client";

import { useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { loadStripe } from "@stripe/stripe-js";
import {
  Elements,
  PaymentElement,
  useStripe,
  useElements,
} from "@stripe/react-stripe-js";

import { Button } from "@/components/atoms/button/button";
import { FormField } from "@/components/molecules/form-field/form-field";
import { useAuth } from "@/lib/hooks/use-auth";
import { queryKeys } from "@/lib/query-keys";
import type { Event } from "@/types/entities";

// Load Stripe once outside of the component
const stripePromise = loadStripe(
  process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? "",
);

const stripeAppearance = {
  theme: "stripe" as const,
  variables: {
    colorPrimary: "#f97316",
    colorBackground: "#ffffff",
    colorText: "#0a0a0a",
    colorDanger: "#ef4444",
    fontFamily: "system-ui, sans-serif",
    borderRadius: "8px",
  },
};

// ─── Coupon Section ────────────────────────────────────────────────────────────

function CouponSection({
  eventId,
  onActivated,
}: {
  eventId: string;
  onActivated: () => void;
}) {
  const [coupon, setCoupon] = useState("");
  const [couponError, setCouponError] = useState<string | null>(null);
  const [couponSuccess, setCouponSuccess] = useState<string | null>(null);
  const [applying, setApplying] = useState(false);

  const handleApply = async () => {
    if (!coupon.trim()) return;
    setApplying(true);
    setCouponError(null);
    setCouponSuccess(null);

    const res = await fetch("/api/coupons/validate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: coupon, eventId }),
    });
    const result = await res.json();
    setApplying(false);

    if (!res.ok || !result.success) {
      setCouponError("This coupon code is invalid or has expired.");
    } else {
      setCouponSuccess("Coupon applied successfully. Your event is now live.");
      setTimeout(onActivated, 1500);
    }
  };

  return (
    <div className="mb-6">
      <p className="text-sm font-medium text-foreground mb-2">
        Have a coupon code?
      </p>
      <div className="flex gap-2">
        <input
          type="text"
          value={coupon}
          onChange={(e) => setCoupon(e.target.value.toUpperCase())}
          placeholder="e.g. DREAMFREE"
          className="flex-1 px-4 py-2.5 text-sm bg-card border border-input rounded-md text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
        />
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleApply}
          disabled={applying || !coupon.trim()}
        >
          {applying ? "Applying…" : "Apply"}
        </Button>
      </div>
      {couponError && (
        <p className="text-xs text-destructive mt-1.5">{couponError}</p>
      )}
      {couponSuccess && (
        <p className="text-xs text-green-400 mt-1.5">{couponSuccess}</p>
      )}
    </div>
  );
}

// ─── Payment Form (inner) ─────────────────────────────────────────────────────

function StripePaymentForm({
  eventId,
  onSuccess,
  onBack,
}: {
  eventId: string;
  onSuccess: () => void;
  onBack: () => void;
}) {
  const stripe = useStripe();
  const elements = useElements();
  const [processing, setProcessing] = useState(false);
  const [payError, setPayError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stripe || !elements) return;

    setProcessing(true);
    setPayError(null);

    const { error } = await stripe.confirmPayment({
      elements,
      confirmParams: {
        return_url: `${window.location.origin}/dashboard/events/${eventId}?payment=success`,
      },
      redirect: "if_required",
    });

    setProcessing(false);

    if (error) {
      setPayError(
        "Payment failed. Please check your card details and try again. Your event has been saved as a draft.",
      );
    } else {
      onSuccess();
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <PaymentElement />

      {payError && (
        <p className="text-sm border border-destructive/50 bg-destructive/10 text-destructive px-3 py-2 rounded-md">
          {payError}
        </p>
      )}

      <div className="flex items-center gap-3 mt-2">
        <Button
          type="button"
          variant="outline"
          size="lg"
          onClick={onBack}
          disabled={processing}
          className="flex-1"
        >
          Back
        </Button>
        <Button
          type="submit"
          variant="primary"
          size="lg"
          disabled={!stripe || !elements || processing}
          className="flex-1"
        >
          {processing ? "Processing…" : "Complete Payment"}
        </Button>
      </div>
    </form>
  );
}

// ─── Payment Screen (outer) ───────────────────────────────────────────────────

interface EventPaymentScreenProps {
  event: Event;
}

export function EventPaymentScreen({
  event,
}: EventPaymentScreenProps): React.ReactElement {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const justCreated = searchParams.get("created") === "true";
  const [clientSecret, setClientSecret] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [activated, setActivated] = useState(false);

  const invalidateEventCache = () => {
    queryClient.invalidateQueries({
      queryKey: queryKeys.events.detail(event.id),
    });
    queryClient.invalidateQueries({ queryKey: queryKeys.events.all });
    if (user?.id) {
      queryClient.invalidateQueries({
        queryKey: queryKeys.events.byOrganizer(user.id),
      });
    }
  };

  useEffect(() => {
    fetch("/api/stripe/create-payment-intent", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ eventId: event.id }),
    })
      .then((r) => r.json())
      .then((res) => {
        if (res.success) {
          setClientSecret(res.data.clientSecret);
        } else {
          setLoadError(res.message ?? "Failed to load payment.");
        }
      })
      .catch(() => setLoadError("Failed to load payment session."));
  }, [event.id]);

  const handleSuccess = () => {
    invalidateEventCache();
    setActivated(true);
    setTimeout(() => router.push(`/dashboard/events/${event.id}`), 2000);
  };

  const handleCouponActivated = () => {
    invalidateEventCache();
    setActivated(true);
    setTimeout(() => router.push(`/dashboard/events/${event.id}`), 1500);
  };

  const handleBack = () => {
    router.push("/dashboard");
  };

  return (
    <div className="max-w-lg w-full mx-auto">
      {/* Event created banner */}
      {justCreated && (
        <div className="mb-6 px-4 py-3 rounded-lg bg-green-500/10 border border-green-500/30 text-green-400 text-sm">
          Event created. Complete payment to make it live.
        </div>
      )}

      {/* Header */}
      <div className="mb-8">
        <h2 className="text-2xl font-bold tracking-tight bg-gradient-to-r from-primary via-[#fb923c] to-foreground bg-clip-text text-transparent">
          Complete Payment
        </h2>
        <p className="text-sm text-muted-foreground mt-1">
          Activate your event to start accepting attendees.
        </p>
      </div>

      {/* Event Summary Card */}
      <div className="bg-white border border-border rounded-xl p-5 mb-6">
        <p className="text-xs uppercase tracking-widest text-muted-foreground mb-2">
          Event Summary
        </p>
        <p className="text-base font-semibold text-foreground">{event.name}</p>
        <div className="flex items-center gap-4 mt-2">
          {event.category && (
            <span className="text-xs text-muted-foreground capitalize">
              {event.category}
            </span>
          )}
          {event.attendeeCap != null && (
            <span className="text-xs text-muted-foreground">
              {event.attendeeCap} max attendees
            </span>
          )}
          <span className="text-xs font-medium text-yellow-400 bg-yellow-500/10 border border-yellow-500/20 px-2 py-0.5 rounded-full">
            Draft
          </span>
        </div>
      </div>

      {/* Success state */}
      {activated && (
        <div className="bg-green-500/10 border border-green-500/30 rounded-xl p-5 mb-6 text-center">
          <p className="text-green-400 font-semibold">
            Payment successful. Your event is now live and accepting attendees.
          </p>
        </div>
      )}

      {!activated && (
        <>
          {/* Coupon section */}
          <CouponSection
            eventId={event.id}
            onActivated={handleCouponActivated}
          />

          <div className="flex items-center gap-3 mb-6">
            <div className="flex-1 h-px bg-border" />
            <span className="text-xs text-muted-foreground">
              or pay with card
            </span>
            <div className="flex-1 h-px bg-border" />
          </div>

          {/* Stripe */}
          {loadError && (
            <p className="text-sm text-destructive mb-4">{loadError}</p>
          )}
          {!clientSecret && !loadError && (
            <div className="h-32 bg-black/5 animate-pulse rounded-lg mb-4" />
          )}
          {clientSecret && (
            <Elements
              stripe={stripePromise}
              options={{ clientSecret, appearance: stripeAppearance }}
            >
              <StripePaymentForm
                eventId={event.id}
                onSuccess={handleSuccess}
                onBack={handleBack}
              />
            </Elements>
          )}
        </>
      )}
    </div>
  );
}
