"use client";

import {
  Elements,
  PaymentElement,
  useElements,
  useStripe,
} from "@stripe/react-stripe-js";
import { loadStripe } from "@stripe/stripe-js";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter, useSearchParams } from "next/navigation";
import { useTheme } from "next-themes";
import { useEffect, useState } from "react";

import { Button } from "@/components/atoms/button/button";
import { useAuth } from "@/lib/hooks/use-auth";
import { queryKeys } from "@/lib/query-keys";
import type { Event } from "@/types/entities";

const stripePromise = loadStripe(
  process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? "",
);

const FLAT_RATE_CENTS = 50000;

function formatUSD(cents: number): string {
  return `$${(cents / 100).toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
}

function cssThemeColor(name: string, fallback: string): string {
  if (typeof window === "undefined") return fallback;
  return (
    getComputedStyle(document.documentElement).getPropertyValue(name).trim() ||
    fallback
  );
}

function CouponSection({
  eventId,
  onApplied,
  disabled,
}: {
  eventId: string;
  onApplied: (discountPercent: number, code: string) => void;
  disabled: boolean;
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
      return;
    }

    const { discountPercent, activated, message } = result.data as {
      discountPercent: number;
      activated: boolean;
      message: string;
    };

    setCouponSuccess(message);
    onApplied(discountPercent, coupon.trim().toUpperCase());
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
          placeholder="e.g. FIRSTDREAM"
          disabled={disabled}
          className="flex-1 px-4 py-2.5 text-sm bg-card border border-input rounded-md text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all disabled:opacity-50"
        />
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleApply}
          disabled={disabled || applying || !coupon.trim()}
        >
          {applying ? "Applying…" : "Apply"}
        </Button>
      </div>
      {couponError && (
        <p className="text-xs text-destructive mt-1.5">{couponError}</p>
      )}
      {couponSuccess && (
        <p className="text-xs text-success-fg mt-1.5">{couponSuccess}</p>
      )}
    </div>
  );
}

function StripePaymentForm({
  eventId,
  mode,
  onSuccess,
  onBack,
}: {
  eventId: string;
  mode: "payment" | "setup";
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

    if (mode === "setup") {
      // 100% off, validate card only, no charge
      const { error, setupIntent } = await stripe.confirmSetup({
        elements,
        confirmParams: {
          return_url: `${window.location.origin}/dashboard/events/${eventId}?payment=success`,
        },
        redirect: "if_required",
      });

      if (error || !setupIntent) {
        setProcessing(false);
        setPayError(
          "Card validation failed. Please check your card details and try again.",
        );
        return;
      }

      // Card is valid. The server verifies this intent with Stripe before activating.
      const res = await fetch(`/api/events/${eventId}/activate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ intentId: setupIntent.id }),
      });

      setProcessing(false);

      if (!res.ok) {
        setPayError(
          "Card verified but failed to activate event. Please try again.",
        );
      } else {
        onSuccess();
      }
    } else {
      // Partial or no discount, charge the card
      const { error, paymentIntent } = await stripe.confirmPayment({
        elements,
        confirmParams: {
          return_url: `${window.location.origin}/dashboard/events/${eventId}?payment=success`,
        },
        redirect: "if_required",
      });

      if (error || !paymentIntent) {
        setProcessing(false);
        setPayError(
          "Payment failed. Please check your card details and try again. Your event has been saved as a draft.",
        );
        return;
      }

      // Activate now with the confirmed intent; the webhook confirms independently.
      const res = await fetch(`/api/events/${eventId}/activate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ intentId: paymentIntent.id }),
      });
      setProcessing(false);
      if (!res.ok) {
        setPayError(
          "Payment went through but the event did not activate yet. It will activate automatically within a minute; refresh to check.",
        );
      } else {
        onSuccess();
      }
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
          {processing
            ? "Processing…"
            : mode === "setup"
              ? "Verify & Activate"
              : "Complete Payment"}
        </Button>
      </div>
    </form>
  );
}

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
  const { resolvedTheme } = useTheme();
  const justCreated = searchParams.get("created") === "true";
  const [clientSecret, setClientSecret] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [activated, setActivated] = useState(false);
  const [discountPercent, setDiscountPercent] = useState(0);
  const [intentLoading, setIntentLoading] = useState(false);
  const [stripeMode, setStripeMode] = useState<"payment" | "setup">("payment");
  const stripeAppearance = {
    theme: resolvedTheme === "dark" ? ("night" as const) : ("stripe" as const),
    variables: {
      colorPrimary: cssThemeColor("--primary", "#363c83"),
      colorBackground: cssThemeColor("--surface", "#fcfaf7"),
      colorText: cssThemeColor("--text", "#161824"),
      colorDanger: cssThemeColor("--danger-fg", "#a94840"),
      fontFamily: "system-ui, sans-serif",
      borderRadius: "8px",
    },
  };

  const dueCents = Math.round(FLAT_RATE_CENTS * (1 - discountPercent / 100));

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

  const fetchIntent = (code: string | null) => {
    setIntentLoading(true);
    setClientSecret(null);
    fetch("/api/stripe/create-payment-intent", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        eventId: event.id,
        couponCode: code ?? undefined,
      }),
    })
      .then((r) => r.json())
      .then((res) => {
        if (res.success) {
          setClientSecret(res.data.clientSecret);
          setStripeMode(res.data.mode ?? "payment");
        } else {
          setLoadError(res.message ?? "Failed to load payment.");
        }
      })
      .catch(() => setLoadError("Failed to load payment session."))
      .finally(() => setIntentLoading(false));
  };

  // Runs once on mount. Coupon application calls fetchIntent again with the new percent.
  // biome-ignore lint/correctness/useExhaustiveDependencies: fetchIntent is recreated every render; re-running would refetch the intent in a loop
  useEffect(() => {
    fetchIntent(null);
  }, []);

  const handleSuccess = () => {
    invalidateEventCache();
    setActivated(true);
    setTimeout(
      () =>
        router.push(`/dashboard/events/${event.id}?payment=success&first=1`),
      400,
    );
  };

  const handleCouponApplied = (percent: number, code: string) => {
    setDiscountPercent(percent);
    fetchIntent(code);
  };

  const handleBack = () => {
    router.push("/dashboard");
  };

  return (
    <div className="max-w-lg w-full mx-auto">
      {justCreated && (
        <div className="mb-6 px-4 py-3 rounded-lg bg-success-bg border border-success-bd text-success-fg text-sm">
          Event created. Complete payment to make it live.
        </div>
      )}

      <div className="mb-8">
        <h2 className="text-2xl font-bold tracking-tight bg-gradient-to-r from-primary via-accent to-heading bg-clip-text text-transparent">
          Complete Payment
        </h2>
        <p className="text-sm text-muted-foreground mt-1">
          Activate your event to start accepting attendees.
        </p>
      </div>

      <div className="bg-surface border border-border rounded-xl p-5 mb-6">
        <p className="text-xs uppercase tracking-widest text-muted-foreground mb-2">
          Event Summary
        </p>
        <p className="text-base font-semibold text-foreground">{event.name}</p>
        <div className="flex items-center gap-4 mt-2 mb-4">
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
          <span className="text-xs font-medium text-warning-fg bg-warning-bg border border-warning-bd px-2 py-0.5 rounded-full">
            Draft
          </span>
        </div>
        <div className="border-t border-border pt-3 flex items-baseline justify-between">
          <span className="text-sm text-muted-foreground">Total due today</span>
          <span className="text-right">
            {discountPercent > 0 && (
              <span className="text-sm text-muted-foreground line-through mr-2">
                {formatUSD(FLAT_RATE_CENTS)}
              </span>
            )}
            <span className="text-xl font-bold text-foreground">
              {formatUSD(dueCents)}
            </span>
          </span>
        </div>
        {discountPercent > 0 && (
          <p className="text-xs text-success-fg mt-1 text-right">
            {discountPercent}% off applied
          </p>
        )}
      </div>

      {activated && (
        <div className="bg-success-bg border border-success-bd rounded-xl p-5 mb-6 text-center">
          <p className="text-success-fg font-semibold">
            Payment successful. Your event is now live and accepting attendees.
          </p>
        </div>
      )}

      {!activated && (
        <>
          <CouponSection
            eventId={event.id}
            onApplied={handleCouponApplied}
            disabled={intentLoading}
          />

          <div className="flex items-center gap-3 mb-6">
            <div className="flex-1 h-px bg-border" />
            <span className="text-xs text-muted-foreground">
              or pay with card
            </span>
            <div className="flex-1 h-px bg-border" />
          </div>

          {loadError && (
            <p className="text-sm text-destructive mb-4">{loadError}</p>
          )}
          {(intentLoading || (!clientSecret && !loadError)) && (
            <div className="h-32 bg-surface-2 animate-pulse rounded-lg mb-4" />
          )}
          {clientSecret && !intentLoading && (
            <Elements
              key={clientSecret}
              stripe={stripePromise}
              options={{ clientSecret, appearance: stripeAppearance }}
            >
              <StripePaymentForm
                eventId={event.id}
                mode={stripeMode}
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
