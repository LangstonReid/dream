"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import * as z from "zod";

import { Button } from "@/components/atoms/button/button";
import { FormField } from "@/components/molecules/form-field/form-field";
import { FormFieldTextarea } from "@/components/molecules/form-field-textarea/form-field-textarea";
import { FormFieldSelect } from "@/components/molecules/form-field-select/form-field-select";
import { useAuth } from "@/lib/hooks/use-auth";

// ─── Validation schema ─────────────────────────────────────────────────────────

const createEventSchema = z.object({
  name: z
    .string()
    .min(1, { message: "Required." })
    .min(3, { message: "Event name must be at least 3 characters." })
    .max(100, { message: "Event name cannot exceed 100 characters." }),
  description: z
    .string()
    .min(1, { message: "Required." })
    .max(1000, { message: "Description cannot exceed 1000 characters." }),
  category: z.string().min(1, { message: "Please select an event category." }),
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
      message: "Attendee cap must be at least 1.",
    }),
});

type CreateEventFormValues = z.infer<typeof createEventSchema>;

const EVENT_CATEGORIES = [
  { value: "networking", label: "Networking" },
  { value: "conference", label: "Conference" },
  { value: "workshop", label: "Workshop" },
  { value: "social", label: "Social" },
  { value: "hackathon", label: "Hackathon" },
  { value: "summit", label: "Summit" },
  { value: "other", label: "Other" },
];

// ─── Component ──────────────────────────────────────────────────────────────

export function CreateEventForm(): React.ReactElement {
  const [serverError, setServerError] = useState<string | null>(null);
  const router = useRouter();
  const { profile, loading: authLoading } = useAuth();

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<CreateEventFormValues>({
    resolver: zodResolver(createEventSchema),
    defaultValues: { name: "", description: "", category: "", attendeeCap: "" },
    mode: "onSubmit", // Only validate on submit, not on every keystroke
    reValidateMode: "onSubmit",
  });

  const descriptionValue = watch("description");

  const onSubmit = async (data: CreateEventFormValues) => {
    console.log(profile);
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
        description: data.description,
        category: data.category,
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

    // Navigate to payment screen with the new event id
    router.push(`/dashboard/events/${result.data.id}/payment`);
  };

  const handleCancel = () => {
    router.push("/dashboard");
  };

  // Wait for profile to be ready before rendering the form
  if (authLoading || !profile) {
    return (
      <div className='max-w-xl w-full mx-auto'>
        <div className='h-8 bg-white/5 rounded w-48 mb-2 animate-pulse' />
        <div className='h-4 bg-white/5 rounded w-64 mb-8 animate-pulse' />
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className='h-14 bg-white/5 rounded-lg mb-6 animate-pulse'
          />
        ))}
      </div>
    );
  }

  return (
    <div className='max-w-xl w-full mx-auto'>
      {/* Header */}
      <div className='flex items-center justify-between mb-8'>
        <div>
          <h2 className='text-2xl font-bold tracking-tight text-foreground'>
            Create a New Event
          </h2>
          <p className='text-sm text-muted-foreground mt-1'>
            Fill in the details — your event saves as a draft.
          </p>
        </div>
        {/* Saving as draft indicator */}
        <span className='flex items-center gap-1.5 text-xs font-medium text-yellow-400 bg-yellow-500/10 border border-yellow-500/20 px-2.5 py-1 rounded-full'>
          <span className='w-1.5 h-1.5 rounded-full bg-yellow-400 animate-pulse' />
          Saving as Draft
        </span>
      </div>

      <form
        onSubmit={handleSubmit(onSubmit)}
        noValidate
        className='flex flex-col'
      >
        {/* Event Name */}
        <FormField
          label='Event Name'
          id='event-name'
          type='text'
          placeholder='e.g. Dream Summit 2026'
          error={errors.name?.message}
          {...register("name")}
        />

        {/* Description */}
        <FormFieldTextarea
          label='Description'
          id='event-description'
          placeholder='Describe your event…'
          rows={4}
          maxLength={1000}
          currentLength={descriptionValue?.length ?? 0}
          error={errors.description?.message}
          {...register("description")}
        />

        {/* Category */}
        <FormFieldSelect
          label='Category'
          id='event-category'
          placeholder='Select a category…'
          options={EVENT_CATEGORIES}
          error={errors.category?.message}
          {...register("category")}
        />

        {/* Attendee Cap */}
        <FormField
          label='Attendee Cap'
          id='event-attendee-cap'
          type='number'
          placeholder='e.g. 100'
          min={1}
          step={1}
          error={errors.attendeeCap?.message}
          {...register("attendeeCap")}
        />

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
            disabled={isSubmitting}
            className='flex-1'
          >
            {isSubmitting ? "Saving…" : "Continue to Payment"}
          </Button>
        </div>
      </form>
    </div>
  );
}
