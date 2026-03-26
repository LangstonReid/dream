"use client";

import { useState, useRef } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import * as z from "zod";
import { ImageIcon } from "lucide-react";

import { Modal } from "@/components/atoms/modal";
import { Button } from "@/components/atoms/button/button";
import { FormField } from "@/components/molecules/form-field/form-field";
import { FormFieldTextarea } from "@/components/molecules/form-field-textarea/form-field-textarea";
import { FormFieldSelect } from "@/components/molecules/form-field-select/form-field-select";
import { useUpdateEvent } from "@/lib/hooks/use-events";
import { EVENT_TYPES } from "@/lib/constants";
import { createClient } from "@/lib/supabase/client";
import type { Event, EventStatus } from "@/types/entities";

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
      (v) => !isNaN(Number(v)) && Number.isInteger(Number(v)) && Number(v) >= 1,
      { message: "Must be a positive whole number." },
    ),
  status: z.enum(["draft", "active", "archived"]),
});

type FormData = z.infer<typeof editEventSchema>;

function getStatuses(paymentCompleted: boolean) {
  return [
    { value: "draft", label: "Draft" },
    ...(paymentCompleted ? [{ value: "active", label: "Active" }] : []),
    { value: "archived", label: "Archived" },
  ];
}

// ─── Props ────────────────────────────────────────────────────────────────────

interface EditEventModalProps {
  event: Event;
  isOpen: boolean;
  onClose: () => void;
}

// ─── Component ────────────────────────────────────────────────────────────────

export function EditEventModal({
  event,
  isOpen,
  onClose,
}: EditEventModalProps): React.ReactElement {
  const [coverImageUrl, setCoverImageUrl] = useState(event.coverImageUrl ?? "");
  const [coverPreview, setCoverPreview] = useState(event.coverImageUrl ?? "");
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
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
      description: event.description ?? "",
      category: event.category ?? "",
      accentColor: event.accentColor ?? "#f97316",
      eventDate: event.eventDate ?? "",
      location: event.location ?? "",
      attendeeCap: event.attendeeCap?.toString() ?? "",
      status: event.status,
    },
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

  const onSubmit = async (data: FormData) => {
    if (
      event.status === "active" &&
      event.attendeeCap !== null &&
      Number(data.attendeeCap) < event.attendeeCap
    ) {
      setError("attendeeCap", {
        message: "Attendee cap cannot be reduced for an active event.",
      });
      return;
    }

    try {
      await updateEvent.mutateAsync({
        id: event.id,
        input: {
          name: data.name,
          hostName: data.hostName,
          description: data.description,
          category: data.category,
          coverImageUrl: coverImageUrl || undefined,
          accentColor: data.accentColor,
          eventDate: data.eventDate || undefined,
          location: data.location,
          attendeeCap: Number(data.attendeeCap),
          status: data.status as EventStatus,
        },
      });
      toast.success("Event updated successfully.");
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Update failed.");
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title='Edit Event'>
      <form onSubmit={handleSubmit(onSubmit)}>
        <div className='grid grid-cols-2 gap-x-4 gap-y-0'>

          {/* Row 1: Event Name | Host Name */}
          <FormField
            label='Event Name'
            placeholder='Dream Summit 2026'
            error={errors.name?.message}
            {...register("name")}
          />
          <FormField
            label='Host Name'
            placeholder='e.g. Buildspace, YC'
            error={errors.hostName?.message}
            {...register("hostName")}
          />

          {/* Row 2: Description (full width) */}
          <div className='col-span-2'>
            <FormFieldTextarea
              label='Event Description'
              placeholder='What is this event about?'
              rows={2}
              maxLength={1000}
              currentLength={descriptionValue?.length ?? 0}
              error={errors.description?.message}
              {...register("description")}
            />
          </div>

          {/* Row 3: Event Type | Attendee Count */}
          <FormFieldSelect
            label='Event Type'
            placeholder='Select type…'
            options={EVENT_TYPES}
            error={errors.category?.message}
            {...register("category")}
          />
          <FormField
            label='Attendee Count'
            type='number'
            placeholder='100'
            min={1}
            step={1}
            error={errors.attendeeCap?.message}
            {...register("attendeeCap")}
          />

          {/* Row 4: Event Date | Location */}
          <FormField
            label='Event Date (optional)'
            type='date'
            error={errors.eventDate?.message}
            {...register("eventDate")}
          />
          <FormField
            label='Location'
            placeholder='SF — Pier 39, or Virtual'
            error={errors.location?.message}
            {...register("location")}
          />

          {/* Row 5: Status (half width) */}
          <div className='col-span-2 grid grid-cols-2 gap-x-4'>
            <FormFieldSelect
              label='Status'
              options={getStatuses(event.paymentCompleted)}
              error={errors.status?.message}
              {...register("status")}
            />
          </div>

          {/* Row 6: Cover Image (full width) */}
          <div className='col-span-2 mb-3'>
            <label className='text-xs font-semibold text-muted-foreground uppercase tracking-wider block mb-1.5'>
              Cover Image{" "}
              <span className='normal-case font-normal text-muted-foreground/60'>(optional)</span>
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
                  alt='Cover preview'
                  className='w-10 h-10 object-cover rounded-lg shrink-0'
                />
              ) : (
                <div className='w-10 h-10 rounded-lg bg-black/5 flex items-center justify-center shrink-0'>
                  <ImageIcon size={14} className='text-muted-foreground/50' />
                </div>
              )}
              <div>
                <p className='text-sm font-medium text-foreground'>
                  {uploading ? "Uploading…" : coverPreview ? "Click to replace" : "Click to upload"}
                </p>
                <p className='text-xs text-muted-foreground'>PNG, JPG, WEBP · max 5 MB</p>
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
              <p className='text-xs text-destructive mt-1'>{uploadError}</p>
            )}
          </div>

          {/* Row 7: Accent Color (full width, inline) */}
          <div className='col-span-2 mb-3'>
            <label className='text-xs font-semibold text-muted-foreground uppercase tracking-wider block mb-1.5'>
              Brand Accent Color
            </label>
            <div className='flex items-center gap-3'>
              <input
                type='color'
                className='w-9 h-9 rounded-lg border border-black/10 cursor-pointer p-0.5 bg-transparent'
                {...register("accentColor")}
              />
              <span className='text-sm text-muted-foreground font-mono'>
                {accentColorValue || "#f97316"}
              </span>
            </div>
          </div>

        </div>

        <div className='flex gap-3 pt-2'>
          <Button
            variant='outline'
            type='button'
            className='flex-1'
            onClick={onClose}
          >
            Cancel
          </Button>
          <Button
            variant='primary'
            type='submit'
            className='flex-1'
            disabled={isSubmitting || uploading || !isDirty}
          >
            {isSubmitting ? "Saving..." : "Save Changes"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
