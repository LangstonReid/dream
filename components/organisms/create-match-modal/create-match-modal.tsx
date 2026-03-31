"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Check, ChevronRight, RotateCcw } from "lucide-react";

import { Modal } from "@/components/atoms/modal";
import { Button } from "@/components/atoms/button/button";
import { useCreateAttendeeMatch } from "@/lib/hooks/use-admin";
import type { AttendeeWithDetails, Match } from "@/types/entities";

interface CreateMatchModalProps {
  eventId: string;
  adminAttendees: AttendeeWithDetails[];
  existingMatches: Match[];
  isOpen: boolean;
  onClose: () => void;
}

export function CreateMatchModal({
  eventId,
  adminAttendees,
  existingMatches,
  isOpen,
  onClose,
}: CreateMatchModalProps): React.ReactElement {
  const createMatch = useCreateAttendeeMatch(eventId);

  const [giverAttendeeId, setGiverAttendeeId] = useState<string | null>(null);
  const [giveId, setGiveId] = useState<string | null>(null);
  const [receiverAttendeeId, setReceiverAttendeeId] = useState<string | null>(null);
  const [dreamId, setDreamId] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const giverEntry = adminAttendees.find((e) => e.attendee.id === giverAttendeeId);
  const receiverEntry = adminAttendees.find((e) => e.attendee.id === receiverAttendeeId);
  const selectedGive = giverEntry?.gives.find((g) => g.id === giveId);
  const selectedDream = receiverEntry?.dreams.find((d) => d.id === dreamId);

  // Attendees eligible as givers (have at least one give)
  const giverCandidates = adminAttendees.filter((e) => e.gives.length > 0);

  // Attendees eligible as receivers (have dreams, not the giver)
  const receiverCandidates = adminAttendees.filter(
    (e) => e.dreams.length > 0 && e.attendee.id !== giverAttendeeId,
  );

  const readyToSubmit = !!(giveId && dreamId);

  function handleReset() {
    setGiverAttendeeId(null);
    setGiveId(null);
    setReceiverAttendeeId(null);
    setDreamId(null);
    setError(null);
  }

  function handleClose() {
    handleReset();
    onClose();
  }

  function selectGiver(id: string) {
    if (giverAttendeeId === id) {
      // Deselect giver → reset everything below
      setGiverAttendeeId(null);
      setGiveId(null);
      setReceiverAttendeeId(null);
      setDreamId(null);
    } else {
      setGiverAttendeeId(id);
      setGiveId(null);
      setReceiverAttendeeId(null);
      setDreamId(null);
    }
    setError(null);
  }

  function selectGive(id: string) {
    setGiveId(giveId === id ? null : id);
    setError(null);
  }

  function selectReceiver(id: string) {
    if (receiverAttendeeId === id) {
      setReceiverAttendeeId(null);
      setDreamId(null);
    } else {
      setReceiverAttendeeId(id);
      setDreamId(null);
    }
    setError(null);
  }

  function selectDream(id: string) {
    setDreamId(dreamId === id ? null : id);
    setError(null);
  }

  async function handleSubmit() {
    if (!giveId || !dreamId) return;

    const isDuplicate = existingMatches.some(
      (m) => m.giveId === giveId && m.dreamId === dreamId,
    );
    if (isDuplicate) {
      setError("A match for this Give and Dream already exists.");
      return;
    }

    setIsSubmitting(true);
    try {
      await createMatch.mutateAsync({ giveId, dreamId });
      toast.success("Match created successfully.");
      handleClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create match.");
    } finally {
      setIsSubmitting(false);
    }
  }

  // ── Step indicator helper ─────────────────────────────────────────────────
  const step = !giverAttendeeId ? 1 : !giveId ? 2 : !receiverAttendeeId ? 3 : !dreamId ? 4 : 5;

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title="Create Match" maxWidth="max-w-2xl">
      {/* Progress steps */}
      <div className="flex items-center gap-1.5 mb-6 text-xs">
        {["Giver", "Give", "Receiver", "Dream"].map((label, i) => {
          const num = i + 1;
          const done = step > num;
          const active = step === num;
          return (
            <div key={label} className="flex items-center gap-1.5">
              <div className={[
                "flex items-center gap-1 px-2 py-1 rounded-full font-medium transition-colors",
                done ? "bg-primary/15 text-primary" : active ? "bg-foreground text-white" : "bg-black/5 text-muted-foreground",
              ].join(" ")}>
                {done ? <Check size={10} /> : <span>{num}</span>}
                <span>{label}</span>
              </div>
              {i < 3 && <ChevronRight size={12} className="text-muted-foreground/40 shrink-0" />}
            </div>
          );
        })}
        {(giverAttendeeId || giveId || receiverAttendeeId || dreamId) && (
          <button
            type="button"
            onClick={handleReset}
            className="ml-auto flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
          >
            <RotateCcw size={11} />
            Reset
          </button>
        )}
      </div>

      <div className="space-y-5">

        {/* ── Step 1: Select Giver ─────────────────────────────────────────── */}
        <Section
          label="1. Select Giver"
          color="orange"
          summary={giverEntry ? giverEntry.attendee.name : null}
          onClear={() => selectGiver(giverAttendeeId!)}
          collapsed={!!giverAttendeeId}
        >
          {giverCandidates.length === 0 ? (
            <p className="text-xs text-muted-foreground italic">No attendees have gives yet.</p>
          ) : (
            <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
              {giverCandidates.map(({ attendee, gives }) => (
                <button
                  key={attendee.id}
                  type="button"
                  onClick={() => selectGiver(attendee.id)}
                  className={[
                    "w-full text-left px-3 py-2.5 rounded-lg border transition-all text-sm",
                    giverAttendeeId === attendee.id
                      ? "border-orange-400 bg-orange-50 text-foreground"
                      : "border-border hover:border-orange-200 hover:bg-orange-50/50",
                  ].join(" ")}
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="font-medium">{attendee.name}</span>
                      <span className="text-muted-foreground text-xs ml-2">{attendee.email}</span>
                    </div>
                    <span className="text-xs text-orange-600 font-medium shrink-0">
                      {gives.length} give{gives.length !== 1 ? "s" : ""}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </Section>

        {/* ── Step 2: Select Give ──────────────────────────────────────────── */}
        {giverAttendeeId && (
          <Section
            label="2. Select Give"
            color="orange"
            summary={selectedGive ? `"${selectedGive.description.slice(0, 60)}${selectedGive.description.length > 60 ? "…" : ""}"` : null}
            onClear={() => selectGive(giveId!)}
            collapsed={!!giveId}
          >
            {giverEntry && giverEntry.gives.length === 0 ? (
              <p className="text-xs text-muted-foreground italic">This attendee has no gives.</p>
            ) : (
              <div className="flex flex-wrap gap-2 max-h-36 overflow-y-auto">
                {giverEntry?.gives.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => selectGive(g.id)}
                    className={[
                      "text-left text-xs px-3 py-1.5 rounded-full border transition-all",
                      giveId === g.id
                        ? "border-orange-400 bg-orange-100 text-orange-800 font-medium"
                        : "border-green-200 bg-green-50 text-green-800 hover:border-orange-300 hover:bg-orange-50",
                    ].join(" ")}
                    title={g.description}
                  >
                    {g.description.length > 60 ? g.description.slice(0, 60) + "…" : g.description}
                  </button>
                ))}
              </div>
            )}
          </Section>
        )}

        {/* ── Step 3: Select Receiver ──────────────────────────────────────── */}
        {giveId && (
          <Section
            label="3. Select Receiver"
            color="blue"
            summary={receiverEntry ? receiverEntry.attendee.name : null}
            onClear={() => selectReceiver(receiverAttendeeId!)}
            collapsed={!!receiverAttendeeId}
          >
            {receiverCandidates.length === 0 ? (
              <p className="text-xs text-muted-foreground italic">No other attendees have dreams yet.</p>
            ) : (
              <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                {receiverCandidates.map(({ attendee, dreams }) => (
                  <button
                    key={attendee.id}
                    type="button"
                    onClick={() => selectReceiver(attendee.id)}
                    className={[
                      "w-full text-left px-3 py-2.5 rounded-lg border transition-all text-sm",
                      receiverAttendeeId === attendee.id
                        ? "border-blue-400 bg-blue-50 text-foreground"
                        : "border-border hover:border-blue-200 hover:bg-blue-50/50",
                    ].join(" ")}
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="font-medium">{attendee.name}</span>
                        <span className="text-muted-foreground text-xs ml-2">{attendee.email}</span>
                      </div>
                      <span className="text-xs text-blue-600 font-medium shrink-0">
                        {dreams.length} dream{dreams.length !== 1 ? "s" : ""}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </Section>
        )}

        {/* ── Step 4: Select Dream ─────────────────────────────────────────── */}
        {receiverAttendeeId && (
          <Section
            label="4. Select Dream"
            color="blue"
            summary={selectedDream ? `"${selectedDream.description.slice(0, 60)}${selectedDream.description.length > 60 ? "…" : ""}"` : null}
            onClear={() => selectDream(dreamId!)}
            collapsed={!!dreamId}
          >
            {receiverEntry && receiverEntry.dreams.length === 0 ? (
              <p className="text-xs text-muted-foreground italic">This attendee has no dreams.</p>
            ) : (
              <div className="flex flex-wrap gap-2 max-h-36 overflow-y-auto">
                {receiverEntry?.dreams.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => selectDream(d.id)}
                    className={[
                      "text-left text-xs px-3 py-1.5 rounded-full border transition-all",
                      dreamId === d.id
                        ? "border-blue-400 bg-blue-100 text-blue-800 font-medium"
                        : "border-blue-200 bg-blue-50 text-blue-800 hover:border-blue-400",
                    ].join(" ")}
                    title={d.description}
                  >
                    {d.description.length > 60 ? d.description.slice(0, 60) + "…" : d.description}
                  </button>
                ))}
              </div>
            )}
          </Section>
        )}

        {/* ── Preview ──────────────────────────────────────────────────────── */}
        {readyToSubmit && giverEntry && receiverEntry && selectedGive && selectedDream && (
          <div className="rounded-xl border border-primary/20 bg-primary/5 px-4 py-3 text-sm space-y-2">
            <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground mb-1">Match Preview</p>
            <div className="flex items-start gap-2">
              <span className="shrink-0 text-xs px-2 py-0.5 rounded-full bg-orange-100 text-orange-700 font-medium">Giver</span>
              <div>
                <span className="font-semibold text-foreground">{giverEntry.attendee.name}</span>
                <span className="text-muted-foreground"> offers: </span>
                <span className="text-foreground">"{selectedGive.description}"</span>
              </div>
            </div>
            <div className="flex items-start gap-2">
              <span className="shrink-0 text-xs px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 font-medium">Receiver</span>
              <div>
                <span className="font-semibold text-foreground">{receiverEntry.attendee.name}</span>
                <span className="text-muted-foreground"> wants: </span>
                <span className="text-foreground">"{selectedDream.description}"</span>
              </div>
            </div>
          </div>
        )}

        {error && (
          <p className="text-xs text-red-600 bg-red-50 border border-red-100 rounded-lg px-3 py-2">
            {error}
          </p>
        )}

        {/* ── Footer ───────────────────────────────────────────────────────── */}
        <div className="flex gap-3 pt-1">
          <Button variant="outline" type="button" className="flex-1" onClick={handleClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            type="button"
            className="flex-1"
            disabled={!readyToSubmit || isSubmitting}
            onClick={handleSubmit}
          >
            {isSubmitting ? "Creating…" : "Create Match"}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

// ── Section wrapper ───────────────────────────────────────────────────────────

interface SectionProps {
  label: string;
  color: "orange" | "blue";
  summary: string | null;
  onClear: () => void;
  collapsed: boolean;
  children: React.ReactNode;
}

function Section({ label, color, summary, onClear, collapsed, children }: SectionProps) {
  const accent = color === "orange"
    ? "text-orange-600 border-orange-200 bg-orange-50/60"
    : "text-blue-600 border-blue-200 bg-blue-50/60";

  return (
    <div className={`rounded-xl border p-4 transition-all ${collapsed ? accent : "border-border bg-white"}`}>
      <div className="flex items-center justify-between mb-3">
        <p className={`text-xs font-semibold uppercase tracking-widest ${collapsed ? (color === "orange" ? "text-orange-600" : "text-blue-600") : "text-muted-foreground"}`}>
          {label}
        </p>
        {collapsed && summary && (
          <button
            type="button"
            onClick={onClear}
            className="text-xs text-muted-foreground hover:text-foreground transition-colors"
          >
            Change
          </button>
        )}
      </div>
      {collapsed && summary ? (
        <p className={`text-sm font-medium ${color === "orange" ? "text-orange-800" : "text-blue-800"}`}>
          {summary}
        </p>
      ) : (
        children
      )}
    </div>
  );
}
