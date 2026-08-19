"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Check, ChevronRight, RotateCcw, Search } from "lucide-react";

import { Modal } from "@/components/atoms/modal";
import { Button } from "@/components/atoms/button/button";
import { Badge } from "@/components/atoms/badge";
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
  const [receiverAttendeeId, setReceiverAttendeeId] = useState<string | null>(
    null,
  );
  const [dreamId, setDreamId] = useState<string | null>(null);
  const [giverSearch, setGiverSearch] = useState("");
  const [receiverSearch, setReceiverSearch] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const giverEntry = adminAttendees.find(
    (e) => e.attendee.id === giverAttendeeId,
  );
  const receiverEntry = adminAttendees.find(
    (e) => e.attendee.id === receiverAttendeeId,
  );
  const selectedGive = giverEntry?.gives.find((g) => g.id === giveId);
  const selectedDream = receiverEntry?.dreams.find((d) => d.id === dreamId);

  // Attendees eligible as givers (have at least one give)
  const giverCandidates = adminAttendees.filter((e) => e.gives.length > 0);

  // Attendees eligible as receivers (have dreams, not the giver)
  const receiverCandidates = adminAttendees.filter(
    (e) => e.dreams.length > 0 && e.attendee.id !== giverAttendeeId,
  );

  // Case-insensitive name/email search
  const filteredGiverCandidates = useMemo(() => {
    const q = giverSearch.trim().toLowerCase();
    if (!q) return giverCandidates;
    return giverCandidates.filter(
      ({ attendee }) =>
        attendee.name.toLowerCase().includes(q) ||
        attendee.email.toLowerCase().includes(q),
    );
  }, [giverCandidates, giverSearch]);

  const filteredReceiverCandidates = useMemo(() => {
    const q = receiverSearch.trim().toLowerCase();
    if (!q) return receiverCandidates;
    return receiverCandidates.filter(
      ({ attendee }) =>
        attendee.name.toLowerCase().includes(q) ||
        attendee.email.toLowerCase().includes(q),
    );
  }, [receiverCandidates, receiverSearch]);

  const readyToSubmit = !!(giveId && dreamId);

  function handleReset() {
    setGiverAttendeeId(null);
    setGiveId(null);
    setReceiverAttendeeId(null);
    setDreamId(null);
    setGiverSearch("");
    setReceiverSearch("");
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
  const step = !giverAttendeeId
    ? 1
    : !giveId
      ? 2
      : !receiverAttendeeId
        ? 3
        : !dreamId
          ? 4
          : 5;

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title="Create Match"
      maxWidth="max-w-2xl"
    >
      {/* Progress steps */}
      <div className="flex items-center gap-1.5 mb-6 text-xs">
        {["Giver", "Give", "Receiver", "Dream"].map((label, i) => {
          const num = i + 1;
          const done = step > num;
          const active = step === num;
          return (
            <div key={label} className="flex items-center gap-1.5">
              <div
                className={[
                  "flex items-center gap-1 px-2 py-1 rounded-full font-medium transition-colors",
                  done
                    ? "bg-primary/15 text-primary"
                    : active
                      ? "bg-foreground text-primary-foreground"
                      : "bg-surface-2 text-muted-foreground",
                ].join(" ")}
              >
                {done ? <Check size={10} /> : <span>{num}</span>}
                <span>{label}</span>
              </div>
              {i < 3 && (
                <ChevronRight
                  size={12}
                  className="text-muted-foreground/40 shrink-0"
                />
              )}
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
            <p className="text-xs text-muted-foreground italic">
              No attendees have gives yet.
            </p>
          ) : (
            <div className="space-y-2">
              <div className="relative">
                <Search
                  size={14}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground/60 pointer-events-none"
                />
                <input
                  type="text"
                  value={giverSearch}
                  onChange={(e) => setGiverSearch(e.target.value)}
                  placeholder="Search by name or email…"
                  className="w-full pl-9 pr-3 py-2 text-sm rounded-sm border border-border bg-surface-2 text-foreground placeholder:text-muted-foreground/50 focus:outline-none focus:border-warning-bd focus:ring-1 focus:ring-warning-bd"
                />
              </div>
              {filteredGiverCandidates.length === 0 ? (
                <p className="text-xs text-muted-foreground italic px-1 py-2">
                  No attendees match &ldquo;{giverSearch}&rdquo;.
                </p>
              ) : (
                <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                  {filteredGiverCandidates.map(({ attendee, gives }) => (
                    <button
                      key={attendee.id}
                      type="button"
                      onClick={() => selectGiver(attendee.id)}
                      className={[
                        "w-full text-left px-3 py-2.5 rounded-sm border transition-all text-sm",
                        giverAttendeeId === attendee.id
                          ? "border-warning-bd bg-warning-bg text-foreground"
                          : "border-border hover:border-warning-bd hover:bg-warning-bg/50",
                      ].join(" ")}
                    >
                      <div className="flex items-center justify-between">
                        <div>
                          <span className="font-medium">{attendee.name}</span>
                          <span className="text-muted-foreground text-xs ml-2">
                            {attendee.email}
                          </span>
                        </div>
                        <span className="text-xs text-warning-fg font-medium shrink-0">
                          {gives.length} give{gives.length !== 1 ? "s" : ""}
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </Section>

        {/* ── Step 2: Select Give ──────────────────────────────────────────── */}
        {giverAttendeeId && (
          <Section
            label="2. Select Give"
            color="orange"
            summary={
              selectedGive
                ? `"${selectedGive.description.slice(0, 60)}${selectedGive.description.length > 60 ? "…" : ""}"`
                : null
            }
            onClear={() => selectGive(giveId!)}
            collapsed={!!giveId}
          >
            {giverEntry && giverEntry.gives.length === 0 ? (
              <p className="text-xs text-muted-foreground italic">
                This attendee has no gives.
              </p>
            ) : (
              <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                {giverEntry?.gives.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => selectGive(g.id)}
                    className={[
                      "w-full text-left rounded-sm border px-3.5 py-3 transition-colors",
                      giveId === g.id
                        ? "border-warning-bd bg-warning-bg ring-1 ring-warning-bd"
                        : "bg-surface-2 border-border/40 hover:border-warning-bd hover:bg-warning-bg/40",
                    ].join(" ")}
                  >
                    <p className="text-sm text-foreground leading-snug mb-1.5">
                      {g.description}
                    </p>
                    {(g.category || (g.tags && g.tags.length > 0)) && (
                      <div className="flex flex-wrap gap-1.5">
                        {g.category && (
                          <Badge variant="primary" className="text-[10px]">
                            {g.category}
                          </Badge>
                        )}
                        {(g.tags ?? []).map((t) => (
                          <span
                            key={t}
                            className="text-[10px] text-muted-foreground bg-surface-2 px-1.5 py-0.5 rounded"
                          >
                            {t}
                          </span>
                        ))}
                      </div>
                    )}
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
              <p className="text-xs text-muted-foreground italic">
                No other attendees have dreams yet.
              </p>
            ) : (
              <div className="space-y-2">
                <div className="relative">
                  <Search
                    size={14}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground/60 pointer-events-none"
                  />
                  <input
                    type="text"
                    value={receiverSearch}
                    onChange={(e) => setReceiverSearch(e.target.value)}
                    placeholder="Search by name or email…"
                    className="w-full pl-9 pr-3 py-2 text-sm rounded-sm border border-border bg-surface-2 text-foreground placeholder:text-muted-foreground/50 focus:outline-none focus:border-info-bd focus:ring-1 focus:ring-info-bd"
                  />
                </div>
                {filteredReceiverCandidates.length === 0 ? (
                  <p className="text-xs text-muted-foreground italic px-1 py-2">
                    No attendees match &ldquo;{receiverSearch}&rdquo;.
                  </p>
                ) : (
                  <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                    {filteredReceiverCandidates.map(({ attendee, dreams }) => (
                      <button
                        key={attendee.id}
                        type="button"
                        onClick={() => selectReceiver(attendee.id)}
                        className={[
                          "w-full text-left px-3 py-2.5 rounded-sm border transition-all text-sm",
                          receiverAttendeeId === attendee.id
                            ? "border-info-bd bg-info-bg text-foreground"
                            : "border-border hover:border-info-bd hover:bg-info-bg/50",
                        ].join(" ")}
                      >
                        <div className="flex items-center justify-between">
                          <div>
                            <span className="font-medium">{attendee.name}</span>
                            <span className="text-muted-foreground text-xs ml-2">
                              {attendee.email}
                            </span>
                          </div>
                          <span className="text-xs text-info-fg font-medium shrink-0">
                            {dreams.length} dream
                            {dreams.length !== 1 ? "s" : ""}
                          </span>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </Section>
        )}

        {/* ── Step 4: Select Dream ─────────────────────────────────────────── */}
        {receiverAttendeeId && (
          <Section
            label="4. Select Dream"
            color="blue"
            summary={
              selectedDream
                ? `"${selectedDream.description.slice(0, 60)}${selectedDream.description.length > 60 ? "…" : ""}"`
                : null
            }
            onClear={() => selectDream(dreamId!)}
            collapsed={!!dreamId}
          >
            {receiverEntry && receiverEntry.dreams.length === 0 ? (
              <p className="text-xs text-muted-foreground italic">
                This attendee has no dreams.
              </p>
            ) : (
              <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                {receiverEntry?.dreams.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => selectDream(d.id)}
                    className={[
                      "w-full text-left rounded-sm border px-3.5 py-3 transition-colors",
                      dreamId === d.id
                        ? "border-info-bd bg-info-bg ring-1 ring-info-bd"
                        : "bg-surface-2 border-border/40 hover:border-info-bd hover:bg-info-bg/40",
                    ].join(" ")}
                  >
                    <p className="text-sm text-foreground leading-snug mb-1.5">
                      {d.description}
                    </p>
                    {(d.category || (d.tags && d.tags.length > 0)) && (
                      <div className="flex flex-wrap gap-1.5">
                        {d.category && (
                          <Badge variant="primary" className="text-[10px]">
                            {d.category}
                          </Badge>
                        )}
                        {(d.tags ?? []).map((t) => (
                          <span
                            key={t}
                            className="text-[10px] text-muted-foreground bg-surface-2 px-1.5 py-0.5 rounded"
                          >
                            {t}
                          </span>
                        ))}
                      </div>
                    )}
                  </button>
                ))}
              </div>
            )}
          </Section>
        )}

        {/* ── Preview ──────────────────────────────────────────────────────── */}
        {readyToSubmit &&
          giverEntry &&
          receiverEntry &&
          selectedGive &&
          selectedDream && (
            <div className="rounded-md border border-primary/20 bg-primary/5 px-4 py-3 text-sm space-y-2">
              <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground mb-1">
                Match Preview
              </p>
              <div className="flex items-start gap-2">
                <span className="shrink-0 text-xs px-2 py-0.5 rounded-full bg-warning-bg text-warning-fg font-medium">
                  Giver
                </span>
                <div>
                  <span className="font-semibold text-foreground">
                    {giverEntry.attendee.name}
                  </span>
                  <span className="text-muted-foreground"> offers: </span>
                  <span className="text-foreground">
                    "{selectedGive.description}"
                  </span>
                </div>
              </div>
              <div className="flex items-start gap-2">
                <span className="shrink-0 text-xs px-2 py-0.5 rounded-full bg-info-bg text-info-fg font-medium">
                  Receiver
                </span>
                <div>
                  <span className="font-semibold text-foreground">
                    {receiverEntry.attendee.name}
                  </span>
                  <span className="text-muted-foreground"> wants: </span>
                  <span className="text-foreground">
                    "{selectedDream.description}"
                  </span>
                </div>
              </div>
            </div>
          )}

        {error && (
          <p className="text-xs text-danger-fg bg-danger-bg border border-danger-bd rounded-lg px-3 py-2">
            {error}
          </p>
        )}

        {/* ── Footer ───────────────────────────────────────────────────────── */}
        <div className="flex gap-3 pt-1">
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

function Section({
  label,
  color,
  summary,
  onClear,
  collapsed,
  children,
}: SectionProps) {
  const accent =
    color === "orange"
      ? "text-warning-fg border-warning-bd bg-warning-bg/60"
      : "text-info-fg border-info-bd bg-info-bg/60";

  return (
    <div
      className={`rounded-xl border p-4 transition-all ${collapsed ? accent : "border-border bg-surface"}`}
    >
      <div className="flex items-center justify-between mb-3">
        <p
          className={`text-xs font-semibold uppercase tracking-widest ${collapsed ? (color === "orange" ? "text-warning-fg" : "text-info-fg") : "text-muted-foreground"}`}
        >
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
        <p
          className={`text-sm font-medium ${color === "orange" ? "text-warning-fg" : "text-info-fg"}`}
        >
          {summary}
        </p>
      ) : (
        children
      )}
    </div>
  );
}
