"use client";

import { useState, useRef } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import * as z from "zod";
import { ImageIcon } from "lucide-react";

import { Button } from "@/components/atoms/button/button";
import { FormField } from "@/components/molecules/form-field/form-field";
import { FormFieldTextarea } from "@/components/molecules/form-field-textarea/form-field-textarea";
import { FormFieldSelect } from "@/components/molecules/form-field-select/form-field-select";
import { useAuth } from "@/lib/hooks/use-auth";
import { EVENT_TYPES } from "@/lib/constants";
import { createClient } from "@/lib/supabase/client";

// ─── Validation schema ─────────────────────────────────────────────────────────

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
    .refine((v) => Number(v) >= 1, {
      message: "Must be at least 1.",
    }),
});

type CreateEventFormValues = z.infer<typeof createEventSchema>;

// ─── Component ──────────────────────────────────────────────────────────────

export function CreateEventForm(): React.ReactElement {
  const [serverError, setServerError] = useState<string | null>(null);
  const [coverImageUrl, setCoverImageUrl] = useState("");
  const [coverPreview, setCoverPreview] = useState("");
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const { profile, loading: authLoading } = useAuth();

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<CreateEventFormValues>({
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
    },
    mode: "onSubmit",
    reValidateMode: "onSubmit",
  });

  const descriptionValue = watch("description");
  const accentColorValue = watch("accentColor");

  const handleCoverImage = async (file: File) => {
    setUploadError(null);
    if (file.size > 5 * 1024 * 1024) {
      setUploadError("Image must be under 5 MB.");
      return;
    }
    setUploading(true);
    try {
      const supabase = createClient();
      const ext = file.name.split(".").pop();
      const path = `events/${crypto.randomUUID()}.${ext}`;
      const { error } = await supabase.storage
        .from("cover-images")
        .upload(path, file);
      if (error) {
        setUploadError("Upload failed. Please try again.");
      } else {
        const { data } = supabase.storage
          .from("cover-images")
          .getPublicUrl(path);
        setCoverImageUrl(data.publicUrl);
        setCoverPreview(URL.createObjectURL(file));
      }
    } catch {
      setUploadError("Upload failed. Please try again.");
    } finally {
      setUploading(false);
    }
  };

  const onSubmit = async (data: CreateEventFormValues) => {
    setServerError(null);

    if (!profile) {
      setServerError(
        "Could not load your profile. Please refresh and try again.",
      );
      return;
    }

    const res = await fetch("/api/events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        organizerId: profile.id,
        tenantId: profile.tenantId,
        name: data.name,
        hostName: data.hostName,
        description: data.description,
        category: data.category,
        coverImageUrl: coverImageUrl || undefined,
        accentColor: data.accentColor,
        eventDate: data.eventDate || undefined,
        location: data.location,
        attendeeCap: Number(data.attendeeCap),
        status: "draft",
      }),
    });

    const result = await res.json();

    if (!res.ok || !result.success) {
      setServerError(
        result.message ?? "Something went wrong. Please try again.",
      );
      return;
    }

    router.push(`/dashboard/events/${result.data.id}/payment?created=true`);
  };

  const handleCancel = () => {
    router.push("/dashboard");
  };

  if (authLoading || !profile) {
    return (
      <div className='max-w-3xl w-full mx-auto'>
        <div className='h-8 bg-black/5 rounded w-48 mb-2 animate-pulse' />
        <div className='h-4 bg-black/5 rounded w-64 mb-8 animate-pulse' />
        <div className='grid grid-cols-2 gap-5'>
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className='h-14 bg-black/5 rounded-lg animate-pulse' />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className='max-w-3xl w-full mx-auto'>
      {/* Header */}
      <div className='flex items-center justify-between mb-8'>
        <div>
          <h2 className='text-2xl font-bold tracking-tight bg-gradient-to-r from-primary via-[#fb923c] to-foreground bg-clip-text text-transparent'>
            Create a New Event
          </h2>
          <p className='text-sm text-muted-foreground mt-1'>
            Fill in the details — your event saves as a draft.
          </p>
        </div>
        <span className='flex items-center gap-1.5 text-xs font-medium text-yellow-400 bg-yellow-500/10 border border-yellow-500/20 px-2.5 py-1 rounded-full'>
          <span className='w-1.5 h-1.5 rounded-full bg-yellow-400 animate-pulse' />
          Saving as Draft
        </span>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <div className='grid grid-cols-2 gap-x-5 gap-y-0'>

          {/* Row 1: Event Name | Host Name */}
          <FormField
            label='Event Name'
            id='event-name'
            type='text'
            placeholder='e.g. Dream Summit 2026'
            error={errors.name?.message}
            {...register("name")}
          />
          <FormField
            label='Organization / Host Name'
            id='event-host-name'
            type='text'
            placeholder='e.g. Buildspace, YC, Acme Corp'
            error={errors.hostName?.message}
            {...register("hostName")}
          />

          {/* Row 2: Description (full width) */}
          <div className='col-span-2'>
            <FormFieldTextarea
              label='Event Description'
              id='event-description'
              placeholder='Describe your event…'
              rows={3}
              maxLength={1000}
              currentLength={descriptionValue?.length ?? 0}
              error={errors.description?.message}
              {...register("description")}
            />
          </div>

          {/* Row 3: Event Type | Attendee Count */}
          <FormFieldSelect
            label='Event Type'
            id='event-type'
            placeholder='Select an event type…'
            options={EVENT_TYPES}
            error={errors.category?.message}
            {...register("category")}
          />
          <FormField
            label='Expected Attendee Count'
            id='event-attendee-cap'
            type='number'
            placeholder='e.g. 100'
            min={1}
            step={1}
            error={errors.attendeeCap?.message}
            {...register("attendeeCap")}
          />

          {/* Row 4: Event Date | Location */}
          <FormField
            label='Event Date (optional)'
            id='event-date'
            type='date'
            error={errors.eventDate?.message}
            {...register("eventDate")}
          />
          <FormField
            label='Location'
            id='event-location'
            type='text'
            placeholder='e.g. San Francisco — Pier 39, or Virtual'
            error={errors.location?.message}
            {...register("location")}
          />

          {/* Row 5: Cover Image (full width) */}
          <div className='col-span-2 mb-6'>
            <label className='text-xs font-semibold text-muted-foreground uppercase tracking-wider block mb-1.5'>
              Cover Image{" "}
              <span className='normal-case font-normal text-muted-foreground/60'>
                (optional)
              </span>
            </label>
            <div
              onClick={() => fileInputRef.current?.click()}
              className={[
                "flex items-center gap-4 border-2 border-dashed rounded-xl p-4 cursor-pointer transition-colors",
                coverPreview
                  ? "border-primary/30 bg-primary/[0.02]"
                  : "border-black/10 hover:border-primary/30 hover:bg-primary/[0.02]",
              ].join(" ")}
            >
              {coverPreview ? (
                <img
                  src={coverPreview}
                  alt='Cover preview'
                  className='w-16 h-16 object-cover rounded-lg shrink-0'
                />
              ) : (
                <div className='w-16 h-16 rounded-lg bg-black/5 flex items-center justify-center shrink-0'>
                  <ImageIcon size={20} className='text-muted-foreground/50' />
                </div>
              )}
              <div>
                <p className='text-sm font-medium text-foreground'>
                  {uploading
                    ? "Uploading…"
                    : coverPreview
                      ? "Click to replace"
                      : "Click to upload"}
                </p>
                <p className='text-xs text-muted-foreground mt-0.5'>
                  PNG, JPG, WEBP · recommended 1200×630 · max 5 MB
                </p>
              </div>
              <input
                ref={fileInputRef}
                type='file'
                accept='image/png,image/jpeg,image/webp'
                className='hidden'
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleCoverImage(file);
                  e.target.value = "";
                }}
              />
            </div>
            {uploadError && (
              <p className='text-xs text-destructive mt-1.5'>{uploadError}</p>
            )}
          </div>

          {/* Row 6: Brand Accent Color (full width, inline) */}
          <div className='col-span-2 mb-6'>
            <label className='text-xs font-semibold text-muted-foreground uppercase tracking-wider block mb-1.5'>
              Brand Accent Color
            </label>
            <div className='flex items-center gap-3'>
              <input
                type='color'
                className='w-10 h-10 rounded-lg border border-black/10 cursor-pointer p-0.5 bg-transparent'
                {...register("accentColor")}
              />
              <span className='text-sm text-muted-foreground font-mono'>
                {accentColorValue || "#f97316"}
              </span>
            </div>
          </div>

        </div>

        {/* Server error */}
        {serverError && (
          <p className='text-sm border border-destructive/50 bg-destructive/10 text-destructive px-3 py-2 rounded-md mb-4'>
            {serverError}
          </p>
        )}

        {/* Actions */}
        <div className='flex items-center gap-3 mt-2'>
          <Button
            type='button'
            variant='outline'
            size='lg'
            onClick={handleCancel}
            disabled={isSubmitting}
            className='flex-1'
          >
            Cancel
          </Button>
          <Button
            type='submit'
            variant='primary'
            size='lg'
            disabled={isSubmitting || uploading}
            className='flex-1'
          >
            {isSubmitting ? "Saving…" : "Continue to Payment"}
          </Button>
        </div>
      </form>
    </div>
  );
}
