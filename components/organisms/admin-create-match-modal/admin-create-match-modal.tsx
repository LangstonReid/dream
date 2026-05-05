"use client";

import { useState, useEffect } from "react";

import { Modal } from "@/components/atoms/modal";
import { Button } from "@/components/atoms/button/button";
import { Select } from "@/components/atoms/select/select";
import { FormError } from "@/components/atoms/form-error/form-error";
import { Label } from "@/components/atoms/label/label";
import type { AdminEvent } from "@/app/api/admin/events/route";
import type { AdminEventAttendee } from "@/app/api/admin/events/[id]/attendees/route";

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

  const [giverAttendeeId, setGiverAttendeeId] = useState("");
  const [receiverAttendeeId, setReceiverAttendeeId] = useState("");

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
      setGiverAttendeeId("");
      setReceiverAttendeeId("");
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
    setGiverAttendeeId("");
    setReceiverAttendeeId("");
    fetch(`/api/admin/events/${selectedEventId}/attendees`)
      .then((r) => r.json())
      .then((json: { success: boolean; data?: AdminEventAttendee[] }) => {
        if (json.success) setAttendees(json.data ?? []);
      })
      .catch(() => {})
      .finally(() => setAttendeesLoading(false));
  }, [selectedEventId]);

  // ── Derived values ───────────────────────────────────────────────────────

  const giverAttendee = attendees.find((a) => a.id === giverAttendeeId);
  const receiverAttendee = attendees.find((a) => a.id === receiverAttendeeId);
  const receiverOptions = attendees.filter((a) => a.id !== giverAttendeeId);

  const directionLabel =
    giverAttendee && receiverAttendee
      ? `${giverAttendee.name} will give to ${receiverAttendee.name}`
      : null;

  // ── Submit ───────────────────────────────────────────────────────────────

  async function handleConfirm() {
    // Client-side validation (matches server rules exactly)
    const nextErrors: FieldErrors = {};
    if (!selectedEventId) nextErrors.event = "Please select an event.";
    if (!giverAttendeeId) nextErrors.giver = "Required.";
    if (!receiverAttendeeId) nextErrors.receiver = "Required.";
    if (
      giverAttendeeId &&
      receiverAttendeeId &&
      giverAttendeeId === receiverAttendeeId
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
          giverAttendeeId,
          receiverAttendeeId,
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
          <div className="w-12 h-12 rounded-full bg-green-500/10 flex items-center justify-center">
            <svg
              className="w-6 h-6 text-green-500"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M5 13l4 4L19 7"
              />
            </svg>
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
            <Label htmlFor="admin-match-giver">Giver</Label>
            <Select
              id="admin-match-giver"
              placeholder={
                !selectedEventId
                  ? "Select an event first"
                  : attendeesLoading
                    ? "Loading attendees…"
                    : "Select the Giver"
              }
              options={attendees.map((a) => ({
                value: a.id,
                label: `${a.name} (${a.email})`,
              }))}
              value={giverAttendeeId}
              disabled={!selectedEventId || attendeesLoading || submitting}
              error={!!errors.giver}
              onChange={(ev) => {
                setGiverAttendeeId(ev.target.value);
                if (ev.target.value === receiverAttendeeId)
                  setReceiverAttendeeId("");
                setErrors((prev) => ({ ...prev, giver: undefined }));
              }}
            />
            <FormError message={errors.giver} />
          </div>

          {/* Receiver */}
          <div>
            <Label htmlFor="admin-match-receiver">Receiver</Label>
            <Select
              id="admin-match-receiver"
              placeholder={
                !selectedEventId
                  ? "Select an event first"
                  : attendeesLoading
                    ? "Loading attendees…"
                    : "Select the Receiver"
              }
              options={receiverOptions.map((a) => ({
                value: a.id,
                label: `${a.name} (${a.email})`,
              }))}
              value={receiverAttendeeId}
              disabled={!selectedEventId || attendeesLoading || submitting}
              error={!!errors.receiver}
              onChange={(ev) => {
                setReceiverAttendeeId(ev.target.value);
                setErrors((prev) => ({ ...prev, receiver: undefined }));
              }}
            />
            <FormError message={errors.receiver} />
          </div>

          {/* Direction label */}
          {directionLabel && (
            <p className="text-sm text-muted-foreground bg-black/[0.03] border border-border rounded-lg px-4 py-3">
              <span className="font-medium text-foreground">
                {giverAttendee?.name}
              </span>
              {" will give to "}
              <span className="font-medium text-foreground">
                {receiverAttendee?.name}
              </span>
            </p>
          )}

          {/* Form-level error */}
          {errors.form && (
            <div className="px-4 py-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm">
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
