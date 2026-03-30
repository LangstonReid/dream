"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import * as z from "zod";

import { Modal } from "@/components/atoms/modal";
import { Button } from "@/components/atoms/button/button";
import { FormFieldSelect } from "@/components/molecules/form-field-select/form-field-select";
import { useCreateAttendeeMatch } from "@/lib/hooks/use-admin";
import type { Attendee, Match } from "@/types/entities";

// ─── Schema ───────────────────────────────────────────────────────────────────

const createMatchSchema = z
  .object({
    giverAttendeeId: z.string().min(1, { message: "Please select a Giver." }),
    receiverAttendeeId: z.string().min(1, { message: "Please select a Receiver." }),
  })
  .refine((d) => d.giverAttendeeId !== d.receiverAttendeeId, {
    message: "Giver and Receiver must be different attendees.",
    path: ["receiverAttendeeId"],
  });

type FormData = z.infer<typeof createMatchSchema>;

// ─── Props ────────────────────────────────────────────────────────────────────

interface CreateMatchModalProps {
  eventId: string;
  attendees: Attendee[];
  existingMatches: Match[];
  isOpen: boolean;
  onClose: () => void;
}

// ─── Component ────────────────────────────────────────────────────────────────

export function CreateMatchModal({
  eventId,
  attendees,
  existingMatches,
  isOpen,
  onClose,
}: CreateMatchModalProps): React.ReactElement {
  const createMatch = useCreateAttendeeMatch(eventId);

  const {
    register,
    handleSubmit,
    watch,
    setError,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({
    resolver: zodResolver(createMatchSchema),
    defaultValues: { giverAttendeeId: "", receiverAttendeeId: "" },
  });

  const giverIdValue = watch("giverAttendeeId");
  const receiverIdValue = watch("receiverAttendeeId");

  const giverName = attendees.find((a) => a.id === giverIdValue)?.name ?? "";
  const receiverName = attendees.find((a) => a.id === receiverIdValue)?.name ?? "";

  const attendeeOptions = [
    { value: "", label: "Select attendee…" },
    ...attendees.map((a) => ({ value: a.id, label: a.name })),
  ];

  const receiverOptions = [
    { value: "", label: "Select attendee…" },
    ...attendees
      .filter((a) => a.id !== giverIdValue)
      .map((a) => ({ value: a.id, label: a.name })),
  ];

  const handleClose = () => {
    reset();
    onClose();
  };

  const onSubmit = async (data: FormData) => {
    // Client-side duplicate detection
    const isDuplicate = existingMatches.some(
      (m) =>
        (m.attendeeAId === data.giverAttendeeId && m.attendeeBId === data.receiverAttendeeId) ||
        (m.attendeeAId === data.receiverAttendeeId && m.attendeeBId === data.giverAttendeeId)
    );

    if (isDuplicate) {
      setError("receiverAttendeeId", {
        message: `A match between ${giverName} and ${receiverName} already exists.`,
      });
      return;
    }

    try {
      await createMatch.mutateAsync({
        attendeeAId: data.giverAttendeeId,
        attendeeBId: data.receiverAttendeeId,
        direction: "a_gives_b",
      });
      toast.success(
        "Match created successfully. Both attendees will be notified when you are ready to send notifications."
      );
      handleClose();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to create match.";
      if (message.includes("already exists")) {
        setError("receiverAttendeeId", { message });
      } else {
        toast.error(message);
      }
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title="Create Match">
      <form onSubmit={handleSubmit(onSubmit)}>
        <FormFieldSelect
          label="Giver"
          options={attendeeOptions}
          error={errors.giverAttendeeId?.message}
          {...register("giverAttendeeId")}
        />

        <FormFieldSelect
          label="Receiver"
          options={receiverOptions}
          error={errors.receiverAttendeeId?.message}
          {...register("receiverAttendeeId")}
        />

        {giverIdValue && receiverIdValue && giverIdValue !== receiverIdValue && (
          <p className="text-sm font-medium text-foreground mb-4 px-3 py-2 bg-primary/5 rounded-lg border border-primary/20">
            <span className="text-primary font-semibold">{giverName}</span>
            {" gives to "}
            <span className="text-primary font-semibold">{receiverName}</span>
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
            disabled={isSubmitting}
          >
            {isSubmitting ? "Creating…" : "Create Match"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
