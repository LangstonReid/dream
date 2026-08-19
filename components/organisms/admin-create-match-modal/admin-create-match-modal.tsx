"use client";

import { Check } from "lucide-react";
import { useEffect, useState } from "react";
import type { AdminEventAttendee } from "@/app/api/admin/events/[id]/attendees/route";
import type { AdminEvent } from "@/app/api/admin/events/route";
import { Button } from "@/components/atoms/button/button";
import { FormError } from "@/components/atoms/form-error/form-error";
import { Label } from "@/components/atoms/label/label";
import { Modal } from "@/components/atoms/modal";
import { Select } from "@/components/atoms/select/select";

// ─── Types ────────────────────────────────────────────────────────────────────

interface FieldErrors {
  event?: string;
  giver?: string;
  receiver?: string;
  form?: string;
}

interface ApiErrorResponse {
  success: false;
  message?: string;
  field?: string;
}

export interface AdminCreateMatchModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
  /** Pre-select an event when opening from an event detail page. */
  preselectedEventId?: string;
}

// ─── Component ────────────────────────────────────────────────────────────────

export function AdminCreateMatchModal({
  open,
  onClose,
  onSuccess,
  preselectedEventId,
}: AdminCreateMatchModalProps): React.ReactElement {
  const [events, setEvents] = useState<AdminEvent[]>([]);
  const [eventsLoading, setEventsLoading] = useState(false);

  const [selectedEventId, setSelectedEventId] = useState(
    preselectedEventId ?? "",
  );
  const [attendees, setAttendees] = useState<AdminEventAttendee[]>([]);
  const [attendeesLoading, setAttendeesLoading] = useState(false);

  const [giveId, setGiveId] = useState("");
  const [dreamId, setDreamId] = useState("");

  const [errors, setErrors] = useState<FieldErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // ── Load events list ─────────────────────────────────────────────────────

  useEffect(() => {
    if (!open) return;
    setEventsLoading(true);
    fetch("/api/admin/events")
      .then((r) => r.json())
      .then((json: { success: boolean; data?: AdminEvent[] }) => {
        if (json.success) setEvents(json.data ?? []);
      })
      .catch(() => {})
      .finally(() => setEventsLoading(false));
  }, [open]);

  // ── Reset state when modal opens ─────────────────────────────────────────

  useEffect(() => {
    if (open) {
      setSelectedEventId(preselectedEventId ?? "");
      setAttendees([]);
      setGiveId("");
      setDreamId("");
      setErrors({});
      setSuccessMessage(null);
    }
  }, [open, preselectedEventId]);

  // ── Load attendees when event is selected ────────────────────────────────

  useEffect(() => {
    if (!selectedEventId) {
      setAttendees([]);
      return;
    }
    setAttendeesLoading(true);
    setGiveId("");
    setDreamId("");
    fetch(`/api/admin/events/${selectedEventId}/attendees`)
      .then((r) => r.json())
      .then((json: { success: boolean; data?: AdminEventAttendee[] }) => {
        if (json.success) setAttendees(json.data ?? []);
      })
      .catch(() => {})
      .finally(() => setAttendeesLoading(false));
  }, [selectedEventId]);

  // ── Derived values ───────────────────────────────────────────────────────

  const giveOptions = attendees.flatMap((attendee) =>
    attendee.gives.map((give) => ({ attendee, give })),
  );
  const dreamOptions = attendees.flatMap((attendee) =>
    attendee.dreams.map((dream) => ({ attendee, dream })),
  );
  const selectedGive = giveOptions.find((option) => option.give.id === giveId);
  const selectedDream = dreamOptions.find(
    (option) => option.dream.id === dreamId,
  );
  const eligibleDreams = dreamOptions.filter(
    (option) => option.attendee.id !== selectedGive?.attendee.id,
  );

  const directionLabel =
    selectedGive && selectedDream
      ? `${selectedGive.attendee.name} will give to ${selectedDream.attendee.name}`
      : null;

  // ── Submit ───────────────────────────────────────────────────────────────

  async function handleConfirm() {
    // Client-side validation (matches server rules exactly)
    const nextErrors: FieldErrors = {};
    if (!selectedEventId) nextErrors.event = "Please select an event.";
    if (!giveId) nextErrors.giver = "Required.";
    if (!dreamId) nextErrors.receiver = "Required.";
    if (
      selectedGive &&
      selectedDream &&
      selectedGive.attendee.id === selectedDream.attendee.id
    ) {
      nextErrors.receiver = "Giver and Receiver cannot be the same person.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    setSubmitting(true);

    try {
      const res = await fetch("/api/admin/matches", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          eventId: selectedEventId,
          giveId,
          dreamId,
        }),
      });
      const json = (await res.json()) as
        | { success: boolean; message?: string; field?: string }
        | ApiErrorResponse;

      if (json.success) {
        setSuccessMessage(
          "Match created successfully. Both attendees will be notified when notifications are sent.",
        );
        setTimeout(() => {
          onSuccess();
          onClose();
        }, 1800);
        return;
      }

      // Map server field errors
      const errJson = json as ApiErrorResponse;
      const field = errJson.field as keyof FieldErrors | undefined;
      if (field && field !== "form") {
        setErrors({ [field]: errJson.message });
      } else {
        setErrors({
          form:
            errJson.message ?? "Match could not be created. Please try again.",
        });
      }
    } catch {
      setErrors({ form: "Match could not be created. Please try again." });
    } finally {
      setSubmitting(false);
    }
  }

  // ── Render ───────────────────────────────────────────────────────────────

  return (
    <Modal
      isOpen={open}
      onClose={onClose}
      title="Create Match"
      maxWidth="max-w-lg"
    >
      {successMessage ? (
        <div className="flex flex-col items-center gap-4 py-6 text-center">
          <div className="w-12 h-12 rounded-full bg-success-bg flex items-center justify-center">
            <Check className="w-6 h-6 text-success-fg" aria-hidden="true" />
          </div>
          <p className="text-sm text-foreground font-medium">
            {successMessage}
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Event */}
          <div>
            <Label htmlFor="admin-match-event">Event</Label>
            <Select
              id="admin-match-event"
              placeholder={
                eventsLoading ? "Loading events…" : "Select an event"
              }
              options={events.map((e) => ({ value: e.id, label: e.name }))}
              value={selectedEventId}
              disabled={eventsLoading || submitting || !!preselectedEventId}
              error={!!errors.event}
              onChange={(ev) => {
                setSelectedEventId(ev.target.value);
                setErrors((prev) => ({ ...prev, event: undefined }));
              }}
            />
            <FormError message={errors.event} />
          </div>

          {/* Giver */}
          <div>
            <Label htmlFor="admin-match-giver">Give</Label>
            <Select
              id="admin-match-giver"
              placeholder={
                !selectedEventId
                  ? "Select an event first"
                  : attendeesLoading
                    ? "Loading attendees…"
                    : "Select a Give"
              }
              options={giveOptions.map(({ attendee, give }) => ({
                value: give.id,
                label: `${attendee.name}: ${give.description}`,
              }))}
              value={giveId}
              disabled={!selectedEventId || attendeesLoading || submitting}
              error={!!errors.giver}
              onChange={(ev) => {
                setGiveId(ev.target.value);
                const nextGive = giveOptions.find(
                  (option) => option.give.id === ev.target.value,
                );
                if (nextGive?.attendee.id === selectedDream?.attendee.id)
                  setDreamId("");
                setErrors((prev) => ({ ...prev, giver: undefined }));
              }}
            />
            <FormError message={errors.giver} />
          </div>

          {/* Receiver */}
          <div>
            <Label htmlFor="admin-match-receiver">Dream</Label>
            <Select
              id="admin-match-receiver"
              placeholder={
                !selectedEventId
                  ? "Select an event first"
                  : attendeesLoading
                    ? "Loading attendees…"
                    : "Select a Dream"
              }
              options={eligibleDreams.map(({ attendee, dream }) => ({
                value: dream.id,
                label: `${attendee.name}: ${dream.description}`,
              }))}
              value={dreamId}
              disabled={!selectedEventId || attendeesLoading || submitting}
              error={!!errors.receiver}
              onChange={(ev) => {
                setDreamId(ev.target.value);
                setErrors((prev) => ({ ...prev, receiver: undefined }));
              }}
            />
            <FormError message={errors.receiver} />
          </div>

          {/* Direction label */}
          {directionLabel && (
            <p className="text-sm text-muted-foreground bg-surface-2 border border-border rounded-lg px-4 py-3">
              <span className="font-medium text-foreground">
                {selectedGive?.attendee.name}
              </span>
              {" will give to "}
              <span className="font-medium text-foreground">
                {selectedDream?.attendee.name}
              </span>
            </p>
          )}

          {/* Form-level error */}
          {errors.form && (
            <div className="px-4 py-3 rounded-xl bg-danger-bg border border-danger-bd text-danger-fg text-sm">
              {errors.form}
            </div>
          )}

          {/* Actions */}
          <div className="flex gap-3 pt-1">
            <Button
              variant="outline"
              size="sm"
              onClick={onClose}
              disabled={submitting}
              className="flex-1"
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={handleConfirm}
              disabled={submitting}
              className="flex-1"
            >
              {submitting ? "Creating…" : "Confirm Match"}
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
}
