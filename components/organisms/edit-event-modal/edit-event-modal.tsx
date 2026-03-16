"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import * as z from "zod";

import { Modal } from "@/components/atoms/modal";
import { Button } from "@/components/atoms/button/button";
import { FormField } from "@/components/molecules/form-field/form-field";
import { FormFieldTextarea } from "@/components/molecules/form-field-textarea/form-field-textarea";
import { FormFieldSelect } from "@/components/molecules/form-field-select/form-field-select";
import { useUpdateEvent } from "@/lib/hooks/use-events";
import { EVENT_CATEGORIES } from "@/lib/constants";
import type { Event, EventStatus } from "@/types/entities";

// ─── Schema ───────────────────────────────────────────────────────────────────

const editEventSchema = z.object({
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
      { message: "Must be a positive whole number." },
    ),
  status: z.enum(["draft", "active", "archived"]),
});

type FormData = z.infer<typeof editEventSchema>;

const STATUSES = [
  { value: "draft", label: "Draft" },
  { value: "archived", label: "Archived" },
];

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
      description: event.description ?? "",
      category: event.category ?? "",
      attendeeCap: event.attendeeCap?.toString() ?? "",
      status: event.status,
    },
  });

  const descriptionValue = watch("description");

  const onSubmit = async (data: FormData) => {
    if (
      event.status === 'active' &&
      event.attendeeCap !== null &&
      Number(data.attendeeCap) < event.attendeeCap
    ) {
      setError('attendeeCap', {
        message: 'Attendee cap cannot be reduced for an active event.',
      });
      return;
    }

    try {
      await updateEvent.mutateAsync({
        id: event.id,
        input: {
          name: data.name,
          description: data.description,
          category: data.category,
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
      <form onSubmit={handleSubmit(onSubmit)} className='space-y-4'>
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
            options={EVENT_CATEGORIES}
            error={errors.category?.message}
            {...register("category")}
          />
          <FormFieldSelect
            label='Status'
            options={STATUSES}
            error={errors.status?.message}
            {...register("status")}
          />
        </div>

        <FormField
          label='Capacity'
          type='number'
          placeholder='100'
          error={errors.attendeeCap?.message}
          {...register("attendeeCap")}
        />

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
            disabled={isSubmitting || !isDirty}
          >
            {isSubmitting ? "Saving..." : "Save Changes"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
