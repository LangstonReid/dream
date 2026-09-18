"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ImageIcon } from "lucide-react";
import { useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import * as z from "zod";
import { Button } from "@/components/atoms/button/button";
import { Modal } from "@/components/atoms/modal";
import { FormField } from "@/components/molecules/form-field/form-field";
import { FormFieldSelect } from "@/components/molecules/form-field-select/form-field-select";
import { FormFieldTextarea } from "@/components/molecules/form-field-textarea/form-field-textarea";
import { DEFAULT_EVENT_ACCENT_COLOR, EVENT_TYPES } from "@/lib/constants";
import { useUpdateEvent } from "@/lib/hooks/use-events";
import type { Event } from "@/types/entities";

// ─── Schema ───────────────────────────────────────────────────────────────────

const editEventSchema = z.object({
  name: z
    .string()
    .min(3, { message: "Minimum 3 characters." })
    .max(100, { message: "Maximum 100 characters." }),
  hostName: z
    .string()
    .min(1, { message: "Required." })
    .max(100, { message: "Maximum 100 characters." }),
  senderName: z
    .string()
    .max(80, { message: "Maximum 80 characters." })
    .optional(),
  replyTo: z
    .string()
    .email({ message: "Enter a valid email address." })
    .or(z.literal(""))
    .optional(),
  description: z
    .string()
    .min(1, { message: "Required." })
    .max(1000, { message: "Maximum 1000 characters." }),
  category: z.string().min(1, { message: "Please select an event type." }),
  accentColor: z.string(),
  eventDate: z.string().optional(),
  location: z
    .string()
    .min(1, { message: "Required." })
    .max(200, { message: "Maximum 200 characters." }),
  attendeeCap: z
    .string()
    .min(1, { message: "Required." })
    .refine(
      (v) =>
        !Number.isNaN(Number(v)) &&
        Number.isInteger(Number(v)) &&
        Number(v) >= 1,
      { message: "Must be a positive whole number." },
    ),
  matchDeliveryTiming: z.enum(["before_during", "after"]),
  matchingMode: z.enum(["ongoing", "pre_event"]),
  onboardingHeadline: z
    .string()
    .max(200, { message: "Maximum 200 characters." })
    .optional(),
});

type FormData = z.infer<typeof editEventSchema>;

// ─── Props ────────────────────────────────────────────────────────────────────

interface EditEventModalProps {
  event: Event;
  attendeeCount: number;
  isOpen: boolean;
  onClose: () => void;
}

// ─── Component ────────────────────────────────────────────────────────────────

export function EditEventModal({
  event,
  attendeeCount,
  isOpen,
  onClose,
}: EditEventModalProps): React.ReactElement {
  const [coverImageUrl, setCoverImageUrl] = useState(event.coverImageUrl ?? "");
  const [coverPreview, setCoverPreview] = useState(event.coverImageUrl ?? "");
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // White-label logo (spec J1)
  const [logoUrl, setLogoUrl] = useState(event.logoUrl ?? "");
  const [logoPreview, setLogoPreview] = useState(event.logoUrl ?? "");
  const [logoUploading, setLogoUploading] = useState(false);
  const [logoUploadError, setLogoUploadError] = useState<string | null>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);

  const updateEvent = useUpdateEvent();

  const {
    register,
    handleSubmit,
    watch,
    setError,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<FormData>({
    resolver: zodResolver(editEventSchema),
    defaultValues: {
      name: event.name,
      hostName: event.hostName ?? "",
      senderName: event.senderName ?? "",
      replyTo: event.replyTo ?? "",
      description: event.description ?? "",
      category: event.category ?? "",
      accentColor: event.accentColor ?? DEFAULT_EVENT_ACCENT_COLOR,
      eventDate: event.eventDate ?? "",
      location: event.location ?? "",
      attendeeCap: event.attendeeCap?.toString() ?? "",
      matchDeliveryTiming: event.matchDeliveryTiming ?? "before_during",
      matchingMode: event.matchingMode ?? "pre_event",
      onboardingHeadline: event.onboardingHeadline ?? "",
    },
  });

  const descriptionValue = watch("description");
  const hostNameValue = watch("hostName");
  const accentColorValue = watch("accentColor");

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

  const onSubmit = async (data: FormData) => {
    const newCap = Number(data.attendeeCap);

    if (newCap < attendeeCount) {
      setError("attendeeCap", {
        message: `Cannot set cap below the current attendee count (${attendeeCount}).`,
      });
      return;
    }

    if (event.attendeeCap !== null && newCap < event.attendeeCap) {
      setError("attendeeCap", {
        message: `Attendee cap cannot be decreased. Current cap is ${event.attendeeCap}.`,
      });
      return;
    }

    try {
      await updateEvent.mutateAsync({
        id: event.id,
        input: {
          name: data.name,
          hostName: data.hostName,
          senderName: data.senderName?.trim() || null,
          replyTo: data.replyTo?.trim() || null,
          description: data.description,
          category: data.category,
          coverImageUrl: coverImageUrl || undefined,
          // Pass null explicitly when cleared so the server zeroes the column
          // (vs. undefined which would leave it untouched).
          logoUrl: logoUrl ? logoUrl : null,
          accentColor: data.accentColor,
          eventDate: data.eventDate || undefined,
          location: data.location,
          attendeeCap: Number(data.attendeeCap),
          matchDeliveryTiming: data.matchDeliveryTiming,
          matchingMode: data.matchingMode,
          onboardingHeadline: data.onboardingHeadline?.trim() || null,
        },
      });
      toast.success("Event updated successfully.");
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Update failed.");
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Edit Event">
      <form onSubmit={handleSubmit(onSubmit)}>
        <div className="grid min-w-0 grid-cols-1 gap-x-4 gap-y-0 sm:grid-cols-2">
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
          <FormField
            label="Invite emails come from"
            placeholder={hostNameValue || "Defaults to the host name"}
            error={errors.senderName?.message}
            {...register("senderName")}
          />
          <FormField
            label="Replies go to"
            placeholder="you@yourorg.com"
            type="email"
            error={errors.replyTo?.message}
            {...register("replyTo")}
          />

          {/* Row 2: Description (full width) */}
          <div className="sm:col-span-2">
            <FormFieldTextarea
              label="Event Description"
              placeholder="What is this event about?"
              rows={2}
              maxLength={1000}
              currentLength={descriptionValue?.length ?? 0}
              error={errors.description?.message}
              {...register("description")}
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
            placeholder="SF, Pier 39, or Virtual"
            error={errors.location?.message}
            {...register("location")}
          />

          {/* Row 4.5: Match delivery timing */}
          <div className="mb-5 sm:col-span-2">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block mb-1.5">
              When should matches be delivered?
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <label className="relative flex items-start gap-3 px-3.5 py-3 rounded-xl border border-border cursor-pointer hover:border-primary/40 hover:bg-primary/[0.02] transition-colors has-[:checked]:border-primary/70 has-[:checked]:bg-primary/[0.04]">
                <input
                  type="radio"
                  value="before_during"
                  {...register("matchDeliveryTiming")}
                  className="mt-0.5 accent-primary"
                />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-foreground leading-tight">
                    Before / During
                  </p>
                  <p className="text-xs text-muted-foreground mt-1 leading-snug">
                    Send emails as soon as you approve matches.
                  </p>
                </div>
              </label>
              <label className="relative flex items-start gap-3 px-3.5 py-3 rounded-xl border border-border cursor-pointer hover:border-primary/40 hover:bg-primary/[0.02] transition-colors has-[:checked]:border-primary/70 has-[:checked]:bg-primary/[0.04]">
                <input
                  type="radio"
                  value="after"
                  {...register("matchDeliveryTiming")}
                  className="mt-0.5 accent-primary"
                />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-foreground leading-tight">
                    After the event
                  </p>
                  <p className="text-xs text-muted-foreground mt-1 leading-snug">
                    Hold all notifications until the event date passes.
                  </p>
                </div>
              </label>
            </div>
          </div>

          {/* Row 4.6: Onboarding headline */}
          <div className="sm:col-span-2">
            <FormField
              label="Onboarding Headline"
              placeholder="Tell us your Dreams. Someone in this room can make them real."
              error={errors.onboardingHeadline?.message}
              {...register("onboardingHeadline")}
            />
            <p className="mt-1 text-xs text-muted-foreground">
              Shown to attendees when they first fill out their dream profile.
              Leave blank for the default.
            </p>
          </div>

          {/* Row 4.6: Matching mode */}
          <div className="mb-5 sm:col-span-2">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block mb-1.5">
              Matching mode
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <label className="relative flex items-start gap-3 px-3.5 py-3 rounded-xl border border-border cursor-pointer hover:border-primary/40 hover:bg-primary/[0.02] transition-colors has-[:checked]:border-primary/70 has-[:checked]:bg-primary/[0.04]">
                <input
                  type="radio"
                  value="pre_event"
                  {...register("matchingMode")}
                  className="mt-0.5 accent-primary"
                />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-foreground leading-tight">
                    Pre-Event
                  </p>
                  <p className="text-xs text-muted-foreground mt-1 leading-snug">
                    For time-bounded events like hackathons or conferences.
                  </p>
                </div>
              </label>
              <label className="relative flex items-start gap-3 px-3.5 py-3 rounded-xl border border-border cursor-pointer hover:border-primary/40 hover:bg-primary/[0.02] transition-colors has-[:checked]:border-primary/70 has-[:checked]:bg-primary/[0.04]">
                <input
                  type="radio"
                  value="ongoing"
                  {...register("matchingMode")}
                  className="mt-0.5 accent-primary"
                />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-foreground leading-tight">
                    Ongoing Community
                  </p>
                  <p className="text-xs text-muted-foreground mt-1 leading-snug">
                    For communities where matching runs continuously.
                  </p>
                </div>
              </label>
            </div>
          </div>

          {/* Row 5: Cover Image (full width) */}
          <div className="mb-3 sm:col-span-2">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block mb-1.5">
              Cover Image{" "}
              <span className="normal-case font-normal text-muted-foreground/60">
                (optional)
              </span>
            </p>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className={[
                "flex w-full min-w-0 items-center gap-3 border-2 border-dashed rounded-xl p-3 text-left cursor-pointer transition-colors",
                coverPreview
                  ? "border-primary/30 bg-primary/[0.02]"
                  : "border-border hover:border-primary/30 hover:bg-primary/[0.02]",
              ].join(" ")}
            >
              {coverPreview ? (
                <img
                  src={coverPreview}
                  alt="Cover preview"
                  className="w-10 h-10 object-cover rounded-lg shrink-0"
                />
              ) : (
                <div className="w-10 h-10 rounded-lg bg-surface-2 flex items-center justify-center shrink-0">
                  <ImageIcon size={14} className="text-muted-foreground/50" />
                </div>
              )}
              <div className="min-w-0">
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
            </button>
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
            {uploadError && (
              <p className="text-xs text-destructive mt-1">{uploadError}</p>
            )}
          </div>

          {/* Row 6: White-label Logo (spec J1) */}
          <div className="mb-3 sm:col-span-2">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block mb-1.5">
              White-Label Logo{" "}
              <span className="normal-case font-normal text-muted-foreground/60">
                (optional)
              </span>
            </p>
            <p className="text-xs text-muted-foreground/70 mb-2">
              Replaces the Dream logo for attendees of this event. Transparent
              PNG recommended.
            </p>
            <div
              className={[
                "flex min-w-0 items-center overflow-hidden border-2 border-dashed rounded-xl transition-colors",
                logoPreview
                  ? "border-primary/30 bg-primary/[0.02]"
                  : "border-border hover:border-primary/30 hover:bg-primary/[0.02]",
              ].join(" ")}
            >
              <button
                type="button"
                onClick={() => logoInputRef.current?.click()}
                className="flex min-w-0 flex-1 items-center gap-3 p-3 text-left"
              >
                {logoPreview ? (
                  <img
                    src={logoPreview}
                    alt="Logo preview"
                    className="w-10 h-10 object-contain rounded-lg shrink-0 bg-white2"
                  />
                ) : (
                  <div className="w-10 h-10 rounded-lg bg-surface-2 flex items-center justify-center shrink-0">
                    <ImageIcon size={14} className="text-muted-foreground/50" />
                  </div>
                )}
                <div className="min-w-0 flex-1">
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
              </button>
              {logoPreview && (
                <button
                  type="button"
                  onClick={removeLogo}
                  className="mr-3 shrink-0 rounded px-2 py-1 text-xs text-muted-foreground hover:text-destructive"
                >
                  Remove
                </button>
              )}
            </div>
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
            {logoUploadError && (
              <p className="text-xs text-destructive mt-1">{logoUploadError}</p>
            )}
          </div>

          {/* Row 7: Accent Color (full width, inline) */}
          <div className="mb-3 sm:col-span-2">
            <label
              htmlFor="edit-event-accent-color"
              className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block mb-1.5"
            >
              Brand Accent Color
            </label>
            <div className="flex items-center gap-3">
              <input
                id="edit-event-accent-color"
                type="color"
                className="w-9 h-9 rounded-lg border border-border cursor-pointer p-0.5 bg-transparent"
                {...register("accentColor")}
              />
              <span className="text-sm text-muted-foreground font-mono">
                {accentColorValue || DEFAULT_EVENT_ACCENT_COLOR}
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-col-reverse gap-3 pt-3 sm:flex-row sm:pt-2">
          <Button
            variant="outline"
            type="button"
            className="w-full whitespace-nowrap sm:flex-1"
            onClick={onClose}
          >
            Cancel
          </Button>
          <Button
            variant="primary"
            type="submit"
            className="w-full whitespace-nowrap sm:flex-1"
            disabled={
              isSubmitting ||
              uploading ||
              logoUploading ||
              (!isDirty &&
                coverImageUrl === (event.coverImageUrl ?? "") &&
                logoUrl === (event.logoUrl ?? ""))
            }
          >
            {isSubmitting ? "Saving..." : "Save Changes"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
