"use client";

import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { loadStripe } from "@stripe/stripe-js";
import {
  Elements,
  PaymentElement,
  useStripe,
  useElements,
} from "@stripe/react-stripe-js";

import { Modal } from "@/components/atoms/modal";
import { Button } from "@/components/atoms/button/button";
import { FormField } from "@/components/molecules/form-field/form-field";
import { FormFieldTextarea } from "@/components/molecules/form-field-textarea/form-field-textarea";
import { FormFieldSelect } from "@/components/molecules/form-field-select/form-field-select";
import { useAuth } from "@/lib/hooks/use-auth";
import type { Event } from "@/types/entities";

// ─── Stripe Config ────────────────────────────────────────────────────────────

const stripePromise = loadStripe(
  process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? "",
);

const stripeAppearance = {
  theme: "night" as const,
  variables: {
    colorPrimary: "#ed295d",
    colorBackground: "#1a1a1a",
    colorText: "#ffffff",
    colorDanger: "#ef4444",
    fontFamily: "system-ui, sans-serif",
    borderRadius: "12px",
  },
};

// ─── Validation Schema ─────────────────────────────────────────────────────────

const createEventSchema = z.object({
  name: z
    .string()
    .min(3, { message: "Minimum 3 characters." })
    .max(100, { message: "Maximum 100 characters." }),
  description: z
    .string()
    .min(1, { message: "Required." })
    .max(1000, { message: "Maximum 1000 characters." }),
  category: z.string().min(1, { message: "Please select a category." }),
  attendeeCap: z
    .string()
    .min(1, { message: "Required." })
    .refine(
      (v) => !isNaN(Number(v)) && Number.isInteger(Number(v)) && Number(v) >= 1,
      {
        message: "Required a positive whole number.",
      },
    ),
});

type FormData = z.infer<typeof createEventSchema>;

const CATEGORIES = [
  { value: "networking", label: "Networking" },
  { value: "conference", label: "Conference" },
  { value: "workshop", label: "Workshop" },
  { value: "social", label: "Social" },
  { value: "hackathon", label: "Hackathon" },
  { value: "summit", label: "Summit" },
  { value: "other", label: "Other" },
];

// ─── Step 3: Payment Flow Components ───────────────────────────────────────────

function PaymentStep({
  event,
  onActivated,
  onClose,
}: {
  event: Event;
  onActivated: () => void;
  onClose: () => void;
}) {
  const [clientSecret, setClientSecret] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [coupon, setCoupon] = useState("");
  const [applying, setApplying] = useState(false);

  useEffect(() => {
    fetch("/api/stripe/create-payment-intent", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ eventId: event.id }),
    })
      .then((r) => r.json())
      .then((res) => {
        if (res.success) setClientSecret(res.data.clientSecret);
        else setError(res.message || "Failed to load payment session.");
      })
      .catch(() => setError("Failed to load payment session."));
  }, [event.id]);

  const handleCoupon = async () => {
    if (!coupon.trim()) return;
    setApplying(true);
    const res = await fetch("/api/coupons/validate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: coupon, eventId: event.id }),
    });
    const result = await res.json();
    setApplying(false);
    if (res.ok && result.success) {
      onActivated();
    } else {
      setError("Invalid or expired coupon.");
    }
  };

  return (
    <div className='space-y-6'>
      <div className='bg-primary/5 border border-primary/20 rounded-xl p-4'>
        <p className='text-sm text-foreground font-medium mb-1'>
          Event Saved as Draft
        </p>
        <p className='text-xs text-muted-foreground'>
          Activate "{event.name}" now to start accepting registrations.
        </p>
      </div>

      <div>
        <label className='text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2 block'>
          Option 1: Coupon Code
        </label>
        <div className='flex gap-2'>
          <input
            type='text'
            value={coupon}
            onChange={(e) => setCoupon(e.target.value.toUpperCase())}
            placeholder='DREAMFREE'
            className='flex-1 px-4 py-2 text-sm bg-white/5 border border-white/10 rounded-lg text-foreground focus:outline-none focus:border-primary transition-all'
          />
          <Button
            variant='outline'
            size='sm'
            onClick={handleCoupon}
            disabled={applying || !coupon.trim()}
          >
            {applying ? "..." : "Apply"}
          </Button>
        </div>
      </div>

      <div className='relative py-2'>
        <div className='absolute inset-0 flex items-center'>
          <span className='w-full border-t border-white/10' />
        </div>
        <div className='relative flex justify-center text-xs uppercase'>
          <span className='bg-[#141414] px-2 text-muted-foreground'>
            or pay with card
          </span>
        </div>
      </div>

      {clientSecret ? (
        <Elements
          stripe={stripePromise}
          options={{ clientSecret, appearance: stripeAppearance }}
        >
          <StripeForm eventId={event.id} onSuccess={onActivated} />
        </Elements>
      ) : error ? (
        <p className='text-xs text-destructive bg-destructive/10 p-3 rounded-lg border border-destructive/20'>
          {error}
        </p>
      ) : (
        <div className='h-48 bg-white/5 animate-pulse rounded-xl' />
      )}

      <Button
        variant='link'
        className='w-full text-muted-foreground text-xs'
        onClick={onClose}
      >
        I'll activate this later
      </Button>
    </div>
  );
}

function StripeForm({
  eventId,
  onSuccess,
}: {
  eventId: string;
  onSuccess: () => void;
}) {
  const stripe = useStripe();
  const elements = useElements();
  const [processing, setProcessing] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stripe || !elements) return;
    setProcessing(true);
    const { error } = await stripe.confirmPayment({
      elements,
      confirmParams: {
        return_url: `${window.location.origin}/dashboard/events/${eventId}?payment=success`,
      },
      redirect: "if_required",
    });
    setProcessing(false);
    if (error) setErr(error.message || "Payment failed.");
    else onSuccess();
  };

  return (
    <form onSubmit={handleSubmit} className='space-y-4'>
      <PaymentElement />
      {err && <p className='text-xs text-destructive'>{err}</p>}
      <Button
        type='submit'
        variant='primary'
        className='w-full'
        size='lg'
        disabled={processing || !stripe}
      >
        {processing ? "Processing..." : "Pay & Activate"}
      </Button>
    </form>
  );
}

// ─── Main Modal Component ─────────────────────────────────────────────────────

interface CreateEventModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export function CreateEventModal({
  isOpen,
  onClose,
  onSuccess,
}: CreateEventModalProps): React.ReactElement {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [createdEvent, setCreatedEvent] = useState<Event | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const { profile } = useAuth();

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
    reset,
  } = useForm<FormData>({
    resolver: zodResolver(createEventSchema),
    defaultValues: { name: "", description: "", category: "", attendeeCap: "" },
  });

  const descriptionValue = watch("description");

  const onSubmitInfo = async (data: FormData) => {
    if (!profile) return;
    setServerError(null);
    setStep(2); // Loading step

    try {
      const res = await fetch("/api/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          organizerId: profile.id,
          tenantId: profile.tenantId,
          name: data.name,
          description: data.description,
          category: data.category,
          attendeeCap: Number(data.attendeeCap),
          status: "draft",
        }),
      });

      const result = await res.json();
      if (res.ok && result.success) {
        setCreatedEvent(result.data);
        setStep(3);
      } else {
        setServerError(result.message || "Creation failed.");
        setStep(1);
      }
    } catch (err) {
      setServerError("Network error.");
      setStep(1);
    }
  };

  const handleActivated = () => {
    onSuccess();
    onClose();
    reset();
    setStep(1);
  };

  const handleClose = () => {
    if (step === 3) onSuccess(); // If they cancel at payment, event is already draft, refresh list
    onClose();
    setTimeout(() => {
      setStep(1);
      reset();
    }, 300);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title={step === 3 ? "Activate Event" : "Create New Event"}
    >
      {step === 1 && (
        <form onSubmit={handleSubmit(onSubmitInfo)} className='space-y-4'>
          <FormField
            label='Event Name'
            placeholder='Dream Summit 2026'
            error={errors.name?.message}
            {...register("name")}
          />
          <FormFieldTextarea
            label='Description'
            placeholder='What is this event about?'
            rows={3}
            maxLength={1000}
            currentLength={descriptionValue?.length ?? 0}
            error={errors.description?.message}
            {...register("description")}
          />
          <div className='grid grid-cols-2 gap-4'>
            <FormFieldSelect
              label='Category'
              options={CATEGORIES}
              error={errors.category?.message}
              {...register("category")}
            />
            <FormField
              label='Capacity'
              type='number'
              placeholder='100'
              error={errors.attendeeCap?.message}
              {...register("attendeeCap")}
            />
          </div>

          {serverError && (
            <p className='text-xs text-destructive text-center'>
              {serverError}
            </p>
          )}

          <div className='flex gap-3 pt-2'>
            <Button
              variant='outline'
              type='button'
              className='flex-1'
              onClick={handleClose}
            >
              Cancel
            </Button>
            <Button
              variant='primary'
              type='submit'
              className='flex-1'
              disabled={isSubmitting}
            >
              {isSubmitting ? "Creating..." : "Continue"}
            </Button>
          </div>
        </form>
      )}

      {step === 2 && (
        <div className='py-20 flex flex-col items-center justify-center space-y-4'>
          <div className='w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin' />
          <p className='text-foreground font-medium'>Creating your event...</p>
        </div>
      )}

      {step === 3 && createdEvent && (
        <PaymentStep
          event={createdEvent}
          onActivated={handleActivated}
          onClose={handleClose}
        />
      )}
    </Modal>
  );
}
