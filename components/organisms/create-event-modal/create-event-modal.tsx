"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import {
  Elements,
  PaymentElement,
  useElements,
  useStripe,
} from "@stripe/react-stripe-js";
import { loadStripe } from "@stripe/stripe-js";
import { ImageIcon } from "lucide-react";
import { memo, useEffect, useRef, useState } from "react";
import { type Control, useForm, useWatch } from "react-hook-form";
import * as z from "zod";
import { Button } from "@/components/atoms/button/button";
import { Modal } from "@/components/atoms/modal";
import { FormField } from "@/components/molecules/form-field/form-field";
import { FormFieldSelect } from "@/components/molecules/form-field-select/form-field-select";
import { FormFieldTextarea } from "@/components/molecules/form-field-textarea/form-field-textarea";
import { EventPreview } from "@/components/organisms/event-preview/event-preview";
import { EVENT_TYPES } from "@/lib/constants";
import { useAuth } from "@/lib/hooks/use-auth";
import { useCreateEvent } from "@/lib/hooks/use-events";
import type { Event } from "@/types/entities";

// ─── Stripe Config ────────────────────────────────────────────────────────────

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
    borderRadius: "12px",
  },
};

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
    .refine((v) => !isNaN(Number(v)), {
      message: "Please enter a valid whole number.",
    })
    .refine((v) => Number.isInteger(Number(v)), {
      message: "Please enter a valid whole number.",
    })
    .refine((v) => Number(v) >= 1, { message: "Must be at least 1." }),
});

type FormData = z.infer<typeof createEventSchema>;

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
  const [stripeMode, setStripeMode] = useState<"payment" | "setup">("payment");
  const [error, setError] = useState<string | null>(null);
  const [coupon, setCoupon] = useState("");
  const [couponSuccess, setCouponSuccess] = useState<string | null>(null);
  const [applying, setApplying] = useState(false);
  const [discountPercent, setDiscountPercent] = useState(0);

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
      <div className="bg-primary/5 border border-primary/20 rounded-xl p-4">
        <p className="text-sm text-foreground font-medium mb-1">
          Event Saved as Draft
        </p>
        <p className="text-xs text-muted-foreground">
          Activate &ldquo;{event.name}&rdquo; now to start accepting registrations.
        </p>
      </div>

      <div>
        <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2 block">
          Option 1: Coupon Code
        </label>
        <div className="flex gap-2">
          <input
            type="text"
            value={coupon}
            onChange={(e) => setCoupon(e.target.value.toUpperCase())}
            placeholder="DREAMFREE"
            className="flex-1 px-4 py-2 text-sm bg-black/5 border border-black/10 rounded-lg text-foreground focus:outline-none focus:border-primary transition-all"
          />
          <Button
            variant="outline"
            size="sm"
            onClick={handleCoupon}
            disabled={applying || !coupon.trim()}
          >
            {applying ? "..." : "Apply"}
          </Button>
        </div>
        {couponSuccess && (
          <p className="text-xs text-green-500 mt-1.5">{couponSuccess}</p>
        )}
        {error && !clientSecret && (
          <p className="text-xs text-destructive mt-1.5">{error}</p>
        )}
      </div>

      <div className="relative py-2">
        <div className="absolute inset-0 flex items-center">
          <span className="w-full border-t border-black/10" />
        </div>
        <div className="relative flex justify-center text-xs uppercase">
          <span className="bg-white px-2 text-muted-foreground">
            {discountPercent >= 100 ? "verify card to activate" : "or pay with card"}
          </span>
        </div>
      </div>

      {clientSecret ? (
        <Elements
          key={clientSecret}
          stripe={stripePromise}
          options={{ clientSecret, appearance: stripeAppearance }}
        >
          <StripeForm eventId={event.id} mode={stripeMode} onSuccess={onActivated} />
        </Elements>
      ) : error ? (
        <p className="text-xs text-destructive bg-destructive/10 p-3 rounded-lg border border-destructive/20">
          {error}
        </p>
      ) : (
        <div className="h-48 bg-black/5 animate-pulse rounded-xl" />
      )}

      <Button
        variant="link"
        className="w-full text-muted-foreground text-xs"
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
        setErr("Card validation failed. Please check your card details and try again.");
        return;
      }

      // Card valid — activate the event
      const res = await fetch(`/api/events/${eventId}/activate`, { method: "POST" });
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
    <form onSubmit={handleSubmit} className="space-y-4">
      <PaymentElement />
      {err && <p className="text-xs text-destructive">{err}</p>}
      <Button
        type="submit"
        variant="primary"
        className="w-full"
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
    <label className="relative flex items-start gap-3 px-3.5 py-3 rounded-xl border border-black/10 cursor-pointer hover:border-primary/40 hover:bg-primary/[0.02] transition-colors has-[:checked]:border-primary/70 has-[:checked]:bg-primary/[0.04]">
      <input
        type="radio"
        value={value}
        {...register}
        className="mt-0.5 accent-primary"
      />
      <div className="min-w-0">
        <p className="text-sm font-semibold text-foreground leading-tight">
          {title}
        </p>
        <p className="text-xs text-muted-foreground mt-1 leading-snug">
          {subtitle}
        </p>
      </div>
    </label>
  );
}

// ─── Isolated field subscribers ───────────────────────────────────────────────
//
// These subscribe to specific form fields via `useWatch` so only *they* re-render
// on keystroke — the big form tree and the expensive EventPreview stay stable
// until their relevant field actually changes.

// Wraps the description textarea so the re-render caused by the character
// counter is scoped to this component only — the siblings (other inputs, the
// cover-image dropzone, the color picker) don't re-render as the user types.
interface DescriptionFieldProps {
  control: Control<FormData>;
  error?: string;
  register: ReturnType<typeof useForm<FormData>>["register"];
}

function DescriptionField({ control, error, register }: DescriptionFieldProps) {
  const value = useWatch({ control, name: "description" }) ?? "";
  return (
    <FormFieldTextarea
      label="Event Description"
      placeholder="What is this event about?"
      rows={2}
      maxLength={1000}
      currentLength={value.length}
      error={error}
      {...register("description")}
    />
  );
}

function AccentColorLabel({ control }: { control: Control<FormData> }) {
  const value = useWatch({ control, name: "accentColor" });
  return (
    <span className="text-sm text-muted-foreground font-mono">
      {value || "#f97316"}
    </span>
  );
}

interface LivePreviewProps {
  control: Control<FormData>;
  coverPreviewUrl: string;
}

const LivePreview = memo(function LivePreview({
  control,
  coverPreviewUrl,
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
      accentColor={values.accentColor ?? "#f97316"}
      coverPreviewUrl={coverPreviewUrl}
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

  // White-label logo (spec J1) — independent of cover image, optional.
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
  } = useForm<FormData>({
    resolver: zodResolver(createEventSchema),
    defaultValues: {
      name: "",
      hostName: "",
      description: "",
      category: "",
      accentColor: "#f97316",
      eventDate: "",
      location: "",
      attendeeCap: "",
      matchDeliveryTiming: "before_during",
    },
  });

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
      setServerError("Unable to load your profile. Please sign out and sign back in.");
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
        status: "draft",
        matchDeliveryTiming: data.matchDeliveryTiming,
      });
      setCreatedEvent(event);
      setStep(3);
    } catch (err) {
      setServerError(err instanceof Error ? err.message : "Creation failed.");
      setStep(1);
    }
  };

  const handleActivated = () => {
    onSuccess(createdEvent!);
    onClose();
    reset();
    setStep(1);
  };

  const handleClose = () => {
    if (step === 3) onSuccess(createdEvent!);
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
      title={step === 3 ? "Activate Event" : "Create New Event"}
      maxWidth={step === 1 ? "max-w-[90vw] w-[90vw]" : "max-w-xl"}
      className={step === 1 ? "h-[90vh]" : ""}
    >
      {step === 1 && (
        <div className="grid grid-cols-1 lg:grid-cols-[30%_1fr] gap-6">
          <form onSubmit={handleSubmit(onSubmitInfo)}>
            <div className="grid grid-cols-1 gap-y-0 gap-x-4 mb-6">
              {/* Row 1: Event Name | Host Name */}
              <FormField
                label="Event Name"
                placeholder="Dream Summit 2026"
                error={errors.name?.message}
                {...register("name")}
              />
              <FormField
                label="Host Name"
                placeholder="e.g. Buildspace, YC"
                error={errors.hostName?.message}
                {...register("hostName")}
              />

              {/* Row 2: Description (full width) */}
              <div className="col-span-2">
                <DescriptionField
                  control={control}
                  register={register}
                  error={errors.description?.message}
                />
              </div>

              {/* Row 3: Event Type | Attendee Count */}
              <FormFieldSelect
                label="Event Type"
                placeholder="Select type…"
                options={EVENT_TYPES}
                error={errors.category?.message}
                {...register("category")}
              />
              <FormField
                label="Attendee Count"
                type="number"
                placeholder="100"
                min={1}
                step={1}
                error={errors.attendeeCap?.message}
                {...register("attendeeCap")}
              />

              {/* Row 4: Event Date | Location */}
              <FormField
                label="Event Date (optional)"
                type="date"
                error={errors.eventDate?.message}
                {...register("eventDate")}
              />
              <FormField
                label="Location"
                placeholder="SF — Pier 39, or Virtual"
                error={errors.location?.message}
                {...register("location")}
              />

              {/* Row 4.5: Match delivery timing (full width) */}
              <div className="col-span-2 mb-5">
                <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block mb-1.5">
                  When should matches be delivered?
                </label>
                <p className="text-xs text-muted-foreground/70 mb-2.5">
                  Controls when approved matches start hitting attendee inboxes.
                  You can change this later.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <TimingOption
                    value="before_during"
                    title="Before / During"
                    subtitle="Send emails as soon as I approve matches. Great if the event is a working room."
                    register={register("matchDeliveryTiming")}
                  />
                  <TimingOption
                    value="after"
                    title="After the event"
                    subtitle="Hold all notifications until the event date passes, then send in one batch."
                    register={register("matchDeliveryTiming")}
                  />
                </div>
              </div>

              {/* Row 5: Cover Image (full width) */}
              <div className="col-span-2 mb-3">
                <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block mb-1.5">
                  Cover Image{" "}
                  <span className="normal-case font-normal text-muted-foreground/60">
                    (optional)
                  </span>
                </label>
                <div
                  onClick={() => fileInputRef.current?.click()}
                  className={[
                    "flex items-center gap-3 border-2 border-dashed rounded-xl p-3 cursor-pointer transition-colors",
                    coverPreview
                      ? "border-primary/30 bg-primary/[0.02]"
                      : "border-black/10 hover:border-primary/30 hover:bg-primary/[0.02]",
                  ].join(" ")}
                >
                  {coverPreview ? (
                    <img
                      src={coverPreview}
                      alt="Cover preview"
                      className="w-10 h-10 object-cover rounded-lg shrink-0"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-lg bg-black/5 flex items-center justify-center shrink-0">
                      <ImageIcon
                        size={14}
                        className="text-muted-foreground/50"
                      />
                    </div>
                  )}
                  <div>
                    <p className="text-sm font-medium text-foreground">
                      {uploading
                        ? "Uploading…"
                        : coverPreview
                          ? "Click to replace"
                          : "Click to upload"}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      PNG, JPG, WEBP · max 5 MB
                    </p>
                  </div>
                  <input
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
                </div>
                {uploadError && (
                  <p className="text-xs text-destructive mt-1">{uploadError}</p>
                )}
              </div>

              {/* Row 5.5: White-label Logo (spec J1) */}
              <div className="col-span-2 mb-3">
                <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block mb-1.5">
                  White-Label Logo{" "}
                  <span className="normal-case font-normal text-muted-foreground/60">
                    (optional)
                  </span>
                </label>
                <p className="text-xs text-muted-foreground/70 mb-2">
                  Replaces the Dream logo for attendees of this event.
                  Transparent PNG recommended.
                </p>
                <div
                  onClick={() => logoInputRef.current?.click()}
                  className={[
                    "flex items-center gap-3 border-2 border-dashed rounded-xl p-3 cursor-pointer transition-colors",
                    logoPreview
                      ? "border-primary/30 bg-primary/[0.02]"
                      : "border-black/10 hover:border-primary/30 hover:bg-primary/[0.02]",
                  ].join(" ")}
                >
                  {logoPreview ? (
                    <img
                      src={logoPreview}
                      alt="Logo preview"
                      className="w-10 h-10 object-contain rounded-lg shrink-0 bg-white/50"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-lg bg-black/5 flex items-center justify-center shrink-0">
                      <ImageIcon
                        size={14}
                        className="text-muted-foreground/50"
                      />
                    </div>
                  )}
                  <div className="flex-1">
                    <p className="text-sm font-medium text-foreground">
                      {logoUploading
                        ? "Uploading…"
                        : logoPreview
                          ? "Click to replace"
                          : "Click to upload"}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      PNG, JPG, WEBP · max 2 MB
                    </p>
                  </div>
                  {logoPreview && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        removeLogo();
                      }}
                      className="text-xs text-muted-foreground hover:text-destructive px-2 py-1 rounded"
                    >
                      Remove
                    </button>
                  )}
                  <input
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
                {logoUploadError && (
                  <p className="text-xs text-destructive mt-1">
                    {logoUploadError}
                  </p>
                )}
              </div>

              {/* Row 6: Accent Color (full width, inline) */}
              <div className="col-span-2 mb-3">
                <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block mb-1.5">
                  Brand Accent Color
                </label>
                <div className="flex items-center gap-3">
                  <input
                    type="color"
                    className="w-9 h-9 rounded-lg border border-black/10 cursor-pointer p-0.5 bg-transparent"
                    {...register("accentColor")}
                  />
                  <AccentColorLabel control={control} />
                </div>
              </div>
            </div>

            {serverError && (
              <p className="text-xs text-destructive text-center mb-3">
                {serverError}
              </p>
            )}

            <div className="flex gap-3 pt-2">
              <Button
                variant="outline"
                type="button"
                className="flex-1"
                onClick={handleClose}
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                type="submit"
                className="flex-1"
                disabled={isSubmitting || uploading}
              >
                {isSubmitting ? "Creating..." : "Continue"}
              </Button>
            </div>
          </form>

          {/* ── Live Preview Panel ───────────────────────────── */}
          <div className="lg:sticky lg:top-0 lg:self-start">
            <LivePreview control={control} coverPreviewUrl={coverPreview} />
          </div>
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
