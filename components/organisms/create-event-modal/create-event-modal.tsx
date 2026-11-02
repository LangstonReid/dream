"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import {
  Elements,
  PaymentElement,
  useElements,
  useStripe,
} from "@stripe/react-stripe-js";
import { loadStripe } from "@stripe/stripe-js";
import { CreditCard, ImageIcon, Loader2, Palette } from "lucide-react";
import { useTheme } from "next-themes";
import { memo, useEffect, useRef, useState } from "react";
import {
  type Control,
  type UseFormRegister,
  useForm,
  useWatch,
} from "react-hook-form";
import * as z from "zod";
import { Button } from "@/components/atoms/button/button";
import { Modal } from "@/components/atoms/modal";
import { EventPreview } from "@/components/organisms/event-preview/event-preview";
import { DEFAULT_EVENT_ACCENT_COLOR, EVENT_TYPES } from "@/lib/constants";
import { useAuth } from "@/lib/hooks/use-auth";
import { useCreateEvent } from "@/lib/hooks/use-events";
import { resolveHostName } from "@/lib/organizer/host-name";
import type { Event } from "@/types/entities";

// ─── Stripe Config ────────────────────────────────────────────────────────────

const stripePromise = loadStripe(
  process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? "",
);

// ─── Validation Schema ─────────────────────────────────────────────────────────

const createEventSchema = z.object({
  name: z
    .string()
    .min(1, { message: "Required." })
    .min(3, { message: "Event name must be at least 3 characters." })
    .max(100, { message: "Event name cannot exceed 100 characters." }),
  hostName: z
    .string()
    .min(1, { message: "Required." })
    .max(100, { message: "Cannot exceed 100 characters." }),
  description: z
    .string()
    .min(1, { message: "Required." })
    .max(1000, { message: "Description cannot exceed 1000 characters." }),
  category: z.string().min(1, { message: "Please select an event type." }),
  accentColor: z.string(),
  eventDate: z.string().optional(),
  matchDeliveryTiming: z.enum(["before_during", "after"]),
  location: z
    .string()
    .min(1, { message: "Required." })
    .max(200, { message: "Cannot exceed 200 characters." }),
  attendeeCap: z
    .string()
    .min(1, { message: "Required." })
    .refine((v) => !Number.isNaN(Number(v)), {
      message: "Please enter a valid whole number.",
    })
    .refine((v) => Number.isInteger(Number(v)), {
      message: "Please enter a valid whole number.",
    })
    .refine((v) => Number(v) >= 1, { message: "Must be at least 1." }),
  onboardingHeadline: z
    .string()
    .max(200, { message: "Cannot exceed 200 characters." })
    .optional(),
});

type FormData = z.infer<typeof createEventSchema>;

function FieldLabel({
  children,
  muted = false,
  htmlFor,
}: {
  children: React.ReactNode;
  muted?: boolean;
  htmlFor: string;
}): React.ReactElement {
  const className = [
    "mb-3 block text-[15px] font-bold leading-none",
    muted ? "text-muted-foreground" : "text-foreground",
  ].join(" ");

  return (
    <label htmlFor={htmlFor} className={className}>
      {children}
    </label>
  );
}

function FieldGroupLabel({
  children,
  muted = false,
}: {
  children: React.ReactNode;
  muted?: boolean;
}): React.ReactElement {
  return (
    <legend
      className={[
        "mb-3 block text-[15px] font-bold leading-none",
        muted ? "text-muted-foreground" : "text-foreground",
      ].join(" ")}
    >
      {children}
    </legend>
  );
}

function FieldError({ message }: { message?: string }): React.ReactNode {
  return message ? (
    <p className="mt-2 text-xs font-medium text-destructive">{message}</p>
  ) : null;
}

function FormCard({
  children,
  className = "",
  tone = "white",
}: {
  children: React.ReactNode;
  className?: string;
  tone?: "white" | "warm";
}): React.ReactElement {
  return (
    <section
      className={[
        "rounded-lg border border-border p-5 shadow-[var(--card-shadow)] sm:p-6",
        tone === "warm" ? "bg-surface-2" : "bg-surface",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {children}
    </section>
  );
}

const inputClass =
  "h-14 w-full rounded-sm border border-border bg-surface px-4 text-base text-foreground outline-none transition placeholder:text-muted-foreground focus:border-primary/60 focus:ring-4 focus:ring-primary/10";

const textareaClass =
  "min-h-[104px] w-full resize-y rounded-sm border border-border bg-surface px-4 py-3 text-base leading-6 text-foreground outline-none transition placeholder:text-muted-foreground focus:border-primary/60 focus:ring-4 focus:ring-primary/10";

function EventTypePicker({
  value,
  error,
  register,
}: {
  value: string;
  error?: string;
  register: UseFormRegister<FormData>;
}): React.ReactElement {
  return (
    <FormCard tone="warm">
      <fieldset>
        <FieldGroupLabel>Event type</FieldGroupLabel>
        <div className="flex flex-wrap gap-3">
          {EVENT_TYPES.map((type) => {
            const selected = value === type.value;
            return (
              <label
                key={type.value}
                className={[
                  "cursor-pointer",
                  "rounded-sm border px-5 py-3 text-sm font-semibold transition sm:text-base",
                  selected
                    ? "border-primary bg-primary text-primary-foreground shadow-[0_8px_18px_var(--primary-tint-bd)]"
                    : "border-border bg-surface text-muted-foreground hover:border-primary/40 hover:text-primary",
                ].join(" ")}
              >
                <input
                  type="radio"
                  value={type.value}
                  className="sr-only"
                  {...register("category")}
                />
                {type.label}
              </label>
            );
          })}
        </div>
      </fieldset>
      <FieldError message={error} />
    </FormCard>
  );
}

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
  const { resolvedTheme } = useTheme();
  const [clientSecret, setClientSecret] = useState<string | null>(null);
  const [stripeMode, setStripeMode] = useState<"payment" | "setup">("payment");
  const [error, setError] = useState<string | null>(null);
  const [coupon, setCoupon] = useState("");
  const [couponSuccess, setCouponSuccess] = useState<string | null>(null);
  const [applying, setApplying] = useState(false);
  const [discountPercent, setDiscountPercent] = useState(0);
  const stripeAppearance = {
    theme: resolvedTheme === "dark" ? ("night" as const) : ("stripe" as const),
    variables: {
      colorPrimary: resolvedTheme === "dark" ? "#7d7fe9" : "#363c83",
      colorBackground: resolvedTheme === "dark" ? "#171a2b" : "#fcfaf7",
      colorText: resolvedTheme === "dark" ? "#f2f1fa" : "#161824",
      colorDanger: resolvedTheme === "dark" ? "#f28b8b" : "#a94840",
      fontFamily: "system-ui, sans-serif",
      borderRadius: "12px",
    },
  };

  const fetchIntent = (percent: number) => {
    setClientSecret(null);
    fetch("/api/stripe/create-payment-intent", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ eventId: event.id, discountPercent: percent }),
    })
      .then((r) => r.json())
      .then((res) => {
        if (res.success) {
          setClientSecret(res.data.clientSecret);
          setStripeMode(res.data.mode ?? "payment");
        } else {
          setError(res.message || "Failed to load payment session.");
        }
      })
      .catch(() => setError("Failed to load payment session."));
  };

  // biome-ignore lint/correctness/useExhaustiveDependencies: fetchIntent is intentionally scoped to this payment event id.
  useEffect(() => {
    fetchIntent(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [event.id]);

  const handleCoupon = async () => {
    if (!coupon.trim()) return;
    setApplying(true);
    setError(null);
    setCouponSuccess(null);
    const res = await fetch("/api/coupons/validate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: coupon, eventId: event.id }),
    });
    const result = await res.json();
    setApplying(false);
    if (res.ok && result.success) {
      const { discountPercent: dp, message } = result.data as {
        discountPercent: number;
        message: string;
      };
      setCouponSuccess(message);
      setDiscountPercent(dp);
      fetchIntent(dp);
    } else {
      setError("This coupon code is invalid or has expired.");
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-md border border-primary/30 bg-primary/10 p-5">
        <p className="mb-1 text-base font-bold text-foreground">
          Event Saved as Draft
        </p>
        <p className="text-sm leading-6 text-muted-foreground">
          Activate &ldquo;{event.name}&rdquo; now to start accepting
          registrations.
        </p>
      </div>

      <div>
        <label
          htmlFor="create-event-coupon"
          className="mb-3 block text-xs font-bold uppercase tracking-[0.16em] text-muted-foreground"
        >
          Option 1: Coupon Code
        </label>
        <div className="flex gap-2">
          <input
            id="create-event-coupon"
            type="text"
            value={coupon}
            onChange={(e) => setCoupon(e.target.value.toUpperCase())}
            placeholder="DREAMFREE"
            className="h-[52px] flex-1 rounded-sm border border-border bg-surface px-4 text-base text-foreground outline-none transition placeholder:text-muted-foreground focus:border-primary/60 focus:ring-4 focus:ring-primary/10"
          />
          <Button
            variant="outline"
            size="sm"
            className="h-[52px] rounded-sm px-5 text-sm font-bold"
            onClick={handleCoupon}
            disabled={applying || !coupon.trim()}
          >
            {applying ? "..." : "Apply"}
          </Button>
        </div>
        {couponSuccess && (
          <p className="mt-2 text-xs font-medium text-success-fg">
            {couponSuccess}
          </p>
        )}
        {error && !clientSecret && (
          <p className="mt-2 text-xs font-medium text-destructive">{error}</p>
        )}
      </div>

      <div className="relative py-2">
        <div className="absolute inset-0 flex items-center">
          <span className="w-full border-t border-border" />
        </div>
        <div className="relative flex justify-center text-xs uppercase">
          <span className="bg-background px-4 font-bold tracking-[0.12em] text-muted-foreground">
            {discountPercent >= 100
              ? "verify card to activate"
              : "or pay with card"}
          </span>
        </div>
      </div>

      {clientSecret ? (
        <div className="rounded-lg border border-border bg-surface p-5 shadow-[var(--card-shadow)]">
          <div className="mb-5 flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-sm bg-primary/10 text-primary">
              <CreditCard size={18} />
            </span>
            <div>
              <p className="text-base font-bold text-foreground">Card</p>
              <p className="text-xs text-muted-foreground">
                Secure activation handled by Stripe.
              </p>
            </div>
          </div>
          <Elements
            key={clientSecret}
            stripe={stripePromise}
            options={{ clientSecret, appearance: stripeAppearance }}
          >
            <StripeForm
              eventId={event.id}
              mode={stripeMode}
              onSuccess={onActivated}
            />
          </Elements>
        </div>
      ) : error ? (
        <p className="rounded-md border border-destructive/20 bg-destructive/10 p-4 text-sm text-destructive">
          {error}
        </p>
      ) : (
        <div className="flex h-48 items-center justify-center rounded-lg bg-surface-2">
          <Loader2 size={24} className="animate-spin text-primary" />
        </div>
      )}

      <Button
        variant="link"
        className="w-full text-xs text-muted-foreground"
        onClick={onClose}
      >
        I&apos;ll activate this later
      </Button>
    </div>
  );
}

function StripeForm({
  eventId,
  mode,
  onSuccess,
}: {
  eventId: string;
  mode: "payment" | "setup";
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
    setErr(null);

    if (mode === "setup") {
      const { error } = await stripe.confirmSetup({
        elements,
        confirmParams: {
          return_url: `${window.location.origin}/dashboard/events/${eventId}?payment=success`,
        },
        redirect: "if_required",
      });

      if (error) {
        setProcessing(false);
        setErr(
          "Card validation failed. Please check your card details and try again.",
        );
        return;
      }

      // Card valid, activate the event
      const res = await fetch(`/api/events/${eventId}/activate`, {
        method: "POST",
      });
      setProcessing(false);
      if (!res.ok) {
        setErr("Card verified but failed to activate event. Please try again.");
      } else {
        onSuccess();
      }
    } else {
      const { error } = await stripe.confirmPayment({
        elements,
        confirmParams: {
          return_url: `${window.location.origin}/dashboard/events/${eventId}?payment=success`,
        },
        redirect: "if_required",
      });
      setProcessing(false);
      if (error)
        setErr(
          "Payment failed. Please check your card details and try again. Your event has been saved as a draft.",
        );
      else onSuccess();
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <PaymentElement />
      {err && <p className="text-xs font-medium text-destructive">{err}</p>}
      <Button
        type="submit"
        variant="primary"
        className="h-[52px] w-full rounded-sm text-base font-bold"
        size="lg"
        disabled={processing || !stripe}
      >
        {processing
          ? "Processing..."
          : mode === "setup"
            ? "Verify & Activate"
            : "Pay & Activate"}
      </Button>
    </form>
  );
}

// ─── Radio-style timing picker ───────────────────────────────────────────────

interface TimingOptionProps {
  value: "before_during" | "after";
  title: string;
  subtitle: string;
  register: ReturnType<ReturnType<typeof useForm<FormData>>["register"]>;
}

function TimingOption({
  value,
  title,
  subtitle,
  register,
}: TimingOptionProps): React.ReactElement {
  return (
    <label className="relative flex cursor-pointer items-start gap-3 rounded-md border border-border bg-surface px-4 py-4 transition-colors hover:border-primary/40 hover:bg-primary/[0.02] has-[:checked]:border-primary/70 has-[:checked]:bg-primary/[0.05]">
      <input
        type="radio"
        value={value}
        {...register}
        className="mt-1 accent-primary"
      />
      <div className="min-w-0">
        <p className="text-sm font-bold leading-tight text-foreground">
          {title}
        </p>
        <p className="mt-1 text-xs leading-5 text-muted-foreground">
          {subtitle}
        </p>
      </div>
    </label>
  );
}

// ─── Isolated field subscribers ───────────────────────────────────────────────
//
// These subscribe to specific form fields via `useWatch` so only *they* re-render
// on keystroke, the big form tree and the expensive EventPreview stay stable
// until their relevant field actually changes.

// Wraps the description textarea so the re-render caused by the character
// counter is scoped to this component only, the siblings (other inputs, the
// cover-image dropzone, the color picker) don't re-render as the user types.
interface DescriptionFieldProps {
  control: Control<FormData>;
  error?: string;
  register: ReturnType<typeof useForm<FormData>>["register"];
}

function DescriptionField({ control, error, register }: DescriptionFieldProps) {
  const value = useWatch({ control, name: "description" }) ?? "";
  return (
    <FormCard>
      <FieldLabel htmlFor="create-event-description">
        Event description
      </FieldLabel>
      <textarea
        id="create-event-description"
        className={textareaClass}
        placeholder="What is this event about?"
        rows={3}
        maxLength={1000}
        {...register("description")}
      />
      <div className="mt-2 flex items-start justify-between gap-3">
        <FieldError message={error} />
        <span
          className={[
            "ml-auto text-[11px]",
            value.length > 1000 ? "text-destructive" : "text-muted-foreground",
          ].join(" ")}
        >
          {value.length}/1000
        </span>
      </div>
    </FormCard>
  );
}

function AccentColorLabel({ control }: { control: Control<FormData> }) {
  const value = useWatch({ control, name: "accentColor" });
  return (
    <span className="font-mono text-sm text-muted-foreground">
      {value || DEFAULT_EVENT_ACCENT_COLOR}
    </span>
  );
}

interface LivePreviewProps {
  control: Control<FormData>;
  coverPreviewUrl: string;
  logoPreviewUrl: string;
}

const LivePreview = memo(function LivePreview({
  control,
  coverPreviewUrl,
  logoPreviewUrl,
}: LivePreviewProps) {
  const values = useWatch({ control });
  return (
    <EventPreview
      name={values.name ?? ""}
      hostName={values.hostName ?? ""}
      description={values.description ?? ""}
      category={values.category ?? ""}
      eventDate={values.eventDate ?? ""}
      location={values.location ?? ""}
      attendeeCap={values.attendeeCap ?? ""}
      accentColor={values.accentColor ?? DEFAULT_EVENT_ACCENT_COLOR}
      coverPreviewUrl={coverPreviewUrl}
      logoPreviewUrl={logoPreviewUrl}
      onboardingHeadline={values.onboardingHeadline ?? ""}
    />
  );
});

// ─── Main Modal Component ─────────────────────────────────────────────────────

interface CreateEventModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (event: Event) => void;
}

export function CreateEventModal({
  isOpen,
  onClose,
  onSuccess,
}: CreateEventModalProps): React.ReactElement {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [createdEvent, setCreatedEvent] = useState<Event | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [coverImageUrl, setCoverImageUrl] = useState("");
  const [coverPreview, setCoverPreview] = useState("");
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // White-label logo (spec J1), independent of cover image, optional.
  const [logoUrl, setLogoUrl] = useState("");
  const [logoPreview, setLogoPreview] = useState("");
  const [logoUploading, setLogoUploading] = useState(false);
  const [logoUploadError, setLogoUploadError] = useState<string | null>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);
  const { user, profile } = useAuth();
  const createEvent = useCreateEvent();

  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
    reset,
    getValues,
    setValue,
  } = useForm<FormData>({
    resolver: zodResolver(createEventSchema),
    defaultValues: {
      name: "",
      hostName: "",
      description: "",
      category: "",
      accentColor: DEFAULT_EVENT_ACCENT_COLOR,
      eventDate: "",
      location: "",
      attendeeCap: "",
      matchDeliveryTiming: "before_during",
      onboardingHeadline: "",
    },
  });
  // The host name starts as the organizer's own (SRS FR-PRO-1: the profile is
  // the default), and stays theirs to change for this event. It is only filled
  // in while the field is empty, so it never overwrites what they typed.
  const defaultHostName = resolveHostName(profile?.hostName, profile?.name);
  useEffect(() => {
    if (isOpen && defaultHostName && !getValues("hostName")) {
      setValue("hostName", defaultHostName);
    }
  }, [isOpen, defaultHostName, getValues, setValue]);
  const selectedCategory = useWatch({ control, name: "category" }) ?? "";

  const handleCoverImage = async (file: File) => {
    setUploadError(null);
    if (file.size > 5 * 1024 * 1024) {
      setUploadError("Image must be under 5 MB.");
      return;
    }
    setUploading(true);
    try {
      const body = new FormData();
      body.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body });
      const json = await res.json();
      if (!json.success) {
        setUploadError(json.message ?? "Upload failed. Please try again.");
      } else {
        setCoverImageUrl(json.data.url);
        setCoverPreview(URL.createObjectURL(file));
      }
    } catch {
      setUploadError("Upload failed. Please try again.");
    } finally {
      setUploading(false);
    }
  };

  const handleLogoUpload = async (file: File) => {
    setLogoUploadError(null);
    if (file.size > 2 * 1024 * 1024) {
      setLogoUploadError("Logo must be under 2 MB.");
      return;
    }
    setLogoUploading(true);
    try {
      const body = new FormData();
      body.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body });
      const json = await res.json();
      if (!json.success) {
        setLogoUploadError(json.message ?? "Upload failed. Please try again.");
      } else {
        setLogoUrl(json.data.url);
        setLogoPreview(URL.createObjectURL(file));
      }
    } catch {
      setLogoUploadError("Upload failed. Please try again.");
    } finally {
      setLogoUploading(false);
    }
  };

  const removeLogo = () => {
    setLogoUrl("");
    setLogoPreview("");
    setLogoUploadError(null);
    if (logoInputRef.current) logoInputRef.current.value = "";
  };

  const onSubmitInfo = async (data: FormData) => {
    const userId = profile?.id ?? user?.id;
    if (!userId) {
      setServerError(
        "Unable to load your profile. Please sign out and sign back in.",
      );
      return;
    }
    setServerError(null);
    setStep(2);

    try {
      const event = await createEvent.mutateAsync({
        organizerId: userId,
        tenantId: profile?.tenantId ?? userId,
        name: data.name,
        hostName: data.hostName,
        description: data.description,
        category: data.category,
        coverImageUrl: coverImageUrl || undefined,
        logoUrl: logoUrl || undefined,
        accentColor: data.accentColor,
        eventDate: data.eventDate || undefined,
        location: data.location,
        attendeeCap: Number(data.attendeeCap),
        matchDeliveryTiming: data.matchDeliveryTiming,
        onboardingHeadline: data.onboardingHeadline || undefined,
      });
      setCreatedEvent(event);
      setStep(3);
    } catch (err) {
      setServerError(err instanceof Error ? err.message : "Creation failed.");
      setStep(1);
    }
  };

  const handleActivated = () => {
    if (!createdEvent) return;
    onSuccess(createdEvent);
    onClose();
    reset();
    setStep(1);
  };

  const handleClose = () => {
    if (step === 3 && createdEvent) onSuccess(createdEvent);
    onClose();
    setTimeout(() => {
      setStep(1);
      reset();
      setCoverImageUrl("");
      setCoverPreview("");
      setUploadError(null);
      setLogoUrl("");
      setLogoPreview("");
      setLogoUploadError(null);
    }, 300);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title={step === 3 ? "Activate Event" : "Create your event"}
      maxWidth={step === 1 ? "max-w-[1480px] w-[94vw]" : "max-w-[720px]"}
      className={step === 1 ? "h-[90vh]" : ""}
    >
      {step === 1 && (
        <div className="-m-6 flex h-[calc(90vh-73px)] flex-col overflow-hidden bg-background">
          <div className="shrink-0 px-5 pt-5 sm:px-8 sm:pt-8">
            <p className="mb-3 text-xs font-extrabold uppercase tracking-[0.22em] text-primary">
              Organizer · Step 1
            </p>
            <h2 className="max-w-3xl text-[44px] font-extrabold leading-none tracking-[-0.055em] text-heading sm:text-[64px]">
              Create your event
            </h2>
            <p className="mt-4 max-w-3xl text-lg leading-8 text-muted-foreground sm:text-xl">
              Tell us about the gathering. Dream will tailor the matchmaking to
              its vibe.
            </p>
          </div>

          <form
            onSubmit={handleSubmit(onSubmitInfo)}
            className="flex min-h-0 flex-1 flex-col"
          >
            <div className="grid min-h-0 flex-1 grid-cols-1 gap-6 overflow-hidden px-5 pb-4 pt-8 sm:px-8 lg:grid-cols-[minmax(0,1fr)_560px]">
              <div className="min-h-0 space-y-5 overflow-y-auto pr-1 pb-5">
                <FormCard>
                  <FieldLabel htmlFor="create-event-name">
                    Event name
                  </FieldLabel>
                  <input
                    id="create-event-name"
                    className={inputClass}
                    placeholder="e.g. Founders Dinner, Spring"
                    {...register("name")}
                  />
                  <FieldError message={errors.name?.message} />
                </FormCard>

                <EventTypePicker
                  value={selectedCategory}
                  error={errors.category?.message}
                  register={register}
                />

                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                  <FormCard tone="warm">
                    <FieldLabel htmlFor="create-event-date">
                      Event date
                    </FieldLabel>
                    <input
                      id="create-event-date"
                      type="date"
                      className={inputClass}
                      {...register("eventDate")}
                    />
                    <FieldError message={errors.eventDate?.message} />
                  </FormCard>

                  <FormCard>
                    <FieldLabel htmlFor="create-event-capacity">
                      Capacity
                    </FieldLabel>
                    <input
                      id="create-event-capacity"
                      type="number"
                      className={inputClass}
                      placeholder="250"
                      min={1}
                      step={1}
                      {...register("attendeeCap")}
                    />
                    <FieldError message={errors.attendeeCap?.message} />
                  </FormCard>
                </div>

                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                  <FormCard>
                    <FieldLabel htmlFor="create-event-location">
                      City / Location
                    </FieldLabel>
                    <input
                      id="create-event-location"
                      className={inputClass}
                      placeholder="San Francisco, CA or Virtual"
                      {...register("location")}
                    />
                    <FieldError message={errors.location?.message} />
                  </FormCard>

                  <FormCard>
                    <FieldLabel htmlFor="create-event-host-name">
                      Host name
                    </FieldLabel>
                    <input
                      id="create-event-host-name"
                      className={inputClass}
                      placeholder="e.g. Buildspace, YC"
                      {...register("hostName")}
                    />
                    <FieldError message={errors.hostName?.message} />
                  </FormCard>
                </div>

                <DescriptionField
                  control={control}
                  register={register}
                  error={errors.description?.message}
                />

                <FormCard>
                  <div className="mb-5 flex items-start justify-between gap-4">
                    <div>
                      <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-primary">
                        Customization
                      </p>
                      <h3 className="mt-2 text-xl font-extrabold tracking-[-0.03em] text-heading">
                        Event look and delivery
                      </h3>
                    </div>
                    <span className="flex h-10 w-10 items-center justify-center rounded-md bg-primary/10 text-primary">
                      <Palette size={18} />
                    </span>
                  </div>

                  <div className="space-y-5">
                    <div>
                      <FieldLabel htmlFor="create-event-cover-image" muted>
                        Cover Image{" "}
                        <span className="font-normal text-muted-foreground">
                          (optional)
                        </span>
                      </FieldLabel>
                      <button
                        type="button"
                        aria-label="Upload cover image"
                        onClick={() => fileInputRef.current?.click()}
                        className={[
                          "flex w-full cursor-pointer items-center gap-3 rounded-md border-2 border-dashed p-3 text-left transition-colors",
                          coverPreview
                            ? "border-primary/30 bg-primary/[0.03]"
                            : "border-border bg-surface-2 hover:border-primary/40 hover:bg-primary/[0.03]",
                        ].join(" ")}
                      >
                        {coverPreview ? (
                          // biome-ignore lint/performance/noImgElement: local upload preview uses an object URL.
                          <img
                            src={coverPreview}
                            alt="Cover preview"
                            className="h-14 w-14 shrink-0 rounded-md object-cover"
                          />
                        ) : (
                          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-md bg-surface-3">
                            <ImageIcon
                              size={18}
                              className="text-muted-foreground"
                            />
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-foreground">
                            {uploading
                              ? "Uploading..."
                              : coverPreview
                                ? "Click to replace"
                                : "Click to upload"}
                          </p>
                          <p className="text-xs leading-5 text-muted-foreground">
                            PNG, JPG, WEBP · max 5 MB
                          </p>
                        </div>
                      </button>
                      <input
                        id="create-event-cover-image"
                        ref={fileInputRef}
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) void handleCoverImage(file);
                          e.target.value = "";
                        }}
                      />
                      <FieldError message={uploadError ?? undefined} />
                    </div>

                    <div>
                      <FieldLabel htmlFor="create-event-logo" muted>
                        White-Label Logo{" "}
                        <span className="font-normal text-muted-foreground">
                          (optional)
                        </span>
                      </FieldLabel>
                      <p className="mb-2 text-xs leading-5 text-muted-foreground">
                        Replaces the Dream logo for attendees of this event.
                        Transparent PNG recommended.
                      </p>
                      <div
                        className={[
                          "flex items-center gap-3 rounded-md border-2 border-dashed p-3 transition-colors",
                          logoPreview
                            ? "border-primary/30 bg-primary/[0.03]"
                            : "border-border bg-surface-2 hover:border-primary/40 hover:bg-primary/[0.03]",
                        ].join(" ")}
                      >
                        <button
                          type="button"
                          aria-label="Upload white-label logo"
                          onClick={() => logoInputRef.current?.click()}
                          className="flex min-w-0 flex-1 items-center gap-3 text-left"
                        >
                          {logoPreview ? (
                            // biome-ignore lint/performance/noImgElement: local upload preview uses an object URL.
                            <img
                              src={logoPreview}
                              alt="Logo preview"
                              className="h-14 w-14 shrink-0 rounded-md bg-surface object-contain"
                            />
                          ) : (
                            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-md bg-surface-3">
                              <ImageIcon
                                size={18}
                                className="text-muted-foreground"
                              />
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-foreground">
                              {logoUploading
                                ? "Uploading..."
                                : logoPreview
                                  ? "Click to replace"
                                  : "Click to upload"}
                            </p>
                            <p className="text-xs leading-5 text-muted-foreground">
                              PNG, JPG, WEBP · max 2 MB
                            </p>
                          </div>
                        </button>
                        {logoPreview && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              removeLogo();
                            }}
                            className="rounded-sm px-3 py-2 text-xs font-bold text-muted-foreground transition hover:bg-destructive/10 hover:text-destructive"
                          >
                            Remove
                          </button>
                        )}
                        <input
                          id="create-event-logo"
                          ref={logoInputRef}
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          className="hidden"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) void handleLogoUpload(file);
                            e.target.value = "";
                          }}
                        />
                      </div>
                      <FieldError message={logoUploadError ?? undefined} />
                    </div>

                    <div>
                      <FieldLabel htmlFor="create-event-accent-color" muted>
                        Brand Accent Color
                      </FieldLabel>
                      <div className="flex items-center gap-3 rounded-md border border-border bg-surface-2 p-3">
                        <input
                          id="create-event-accent-color"
                          type="color"
                          className="h-11 w-11 cursor-pointer rounded-md border border-border bg-transparent p-1"
                          {...register("accentColor")}
                        />
                        <AccentColorLabel control={control} />
                      </div>
                    </div>

                    <div>
                      <FieldLabel htmlFor="create-event-headline" muted>
                        Onboarding Headline{" "}
                        <span className="font-normal text-muted-foreground">
                          (optional)
                        </span>
                      </FieldLabel>
                      <p className="mb-2 text-xs leading-5 text-muted-foreground">
                        Shown to attendees when they first fill out their dream
                        profile. Defaults to "Tell us your Dreams. Someone in
                        this room can make them real."
                      </p>
                      <input
                        id="create-event-headline"
                        className={inputClass}
                        placeholder="Tell us your Dreams. Someone in this room can make them real."
                        {...register("onboardingHeadline")}
                      />
                      <FieldError
                        message={errors.onboardingHeadline?.message}
                      />
                    </div>

                    <fieldset>
                      <FieldGroupLabel muted>
                        When should matches be delivered?
                      </FieldGroupLabel>
                      <p className="mb-3 text-xs leading-5 text-muted-foreground">
                        Controls when approved matches start hitting attendee
                        inboxes. You can change this later.
                      </p>
                      <div className="grid grid-cols-1 gap-2">
                        <TimingOption
                          value="before_during"
                          title="Before / During"
                          subtitle="Send emails as soon as I approve matches."
                          register={register("matchDeliveryTiming")}
                        />
                        <TimingOption
                          value="after"
                          title="After the event"
                          subtitle="Hold notifications until the event date passes."
                          register={register("matchDeliveryTiming")}
                        />
                      </div>
                    </fieldset>
                  </div>
                </FormCard>
              </div>

              <aside className="hidden min-h-0 overflow-hidden lg:block">
                <LivePreview
                  control={control}
                  coverPreviewUrl={coverPreview}
                  logoPreviewUrl={logoPreview}
                />
              </aside>
            </div>

            <div className="shrink-0 flex flex-col gap-3 border-t border-border bg-background px-5 py-4 sm:flex-row sm:px-8">
              {serverError && (
                <p className="flex-1 self-center text-sm font-medium text-destructive">
                  {serverError}
                </p>
              )}
              <div className="flex flex-1 gap-3 sm:ml-auto sm:max-w-sm">
                <Button
                  variant="outline"
                  type="button"
                  className="h-[52px] flex-1 rounded-sm text-base font-bold"
                  onClick={handleClose}
                >
                  Cancel
                </Button>
                <Button
                  variant="primary"
                  type="submit"
                  className="h-[52px] flex-1 rounded-sm text-base font-bold shadow-[0_8px_22px_var(--primary-tint-bd)]"
                  disabled={isSubmitting || uploading || logoUploading}
                >
                  {isSubmitting ? "Creating..." : "Continue"}
                </Button>
              </div>
            </div>
          </form>
        </div>
      )}

      {step === 2 && (
        <div className="py-20 flex flex-col items-center justify-center space-y-4">
          <div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin" />
          <p className="text-foreground font-medium">Creating your event...</p>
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
