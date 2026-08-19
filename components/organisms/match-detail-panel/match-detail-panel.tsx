"use client";

import { useState } from "react";
import { X, ArrowRight, Zap, Trash2 } from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";

import { Badge } from "@/components/atoms/badge";
import { Button } from "@/components/atoms/button/button";
import {
  useUpdateAdminMatch,
  useDeleteAdminMatch,
} from "@/lib/hooks/use-admin";
import type { Match, Attendee, MatchStatus } from "@/types/entities";

// ─── Helpers ──────────────────────────────────────────────────────────────────

const STATUS_OPTIONS: {
  value: MatchStatus;
  label: string;
  description: string;
}[] = [
  { value: "pending", label: "Pending", description: "Awaiting notification" },
  {
    value: "notified",
    label: "Notified",
    description: "Attendees have been notified",
  },
  { value: "accepted", label: "Accepted", description: "Match was accepted" },
  { value: "declined", label: "Declined", description: "Match was declined" },
];

function statusVariant(status: MatchStatus) {
  switch (status) {
    case "pending":
      return "warning" as const;
    case "notified":
      return "info" as const;
    case "accepted":
      return "success" as const;
    case "declined":
      return "danger" as const;
    default:
      return "secondary" as const;
  }
}

// ─── Props ────────────────────────────────────────────────────────────────────

interface MatchDetailPanelProps {
  match: Match | null;
  attendees: Attendee[];
  eventId: string;
  onClose: () => void;
  onDeleted: () => void;
}

// ─── Component ────────────────────────────────────────────────────────────────

export function MatchDetailPanel({
  match,
  attendees,
  eventId,
  onClose,
  onDeleted,
}: MatchDetailPanelProps): React.ReactElement {
  const isOpen = !!match;
  const updateMatch = useUpdateAdminMatch(eventId);
  const deleteMatch = useDeleteAdminMatch(eventId);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const giver = attendees.find((a) => a.id === match?.attendeeAId);
  const receiver = attendees.find((a) => a.id === match?.attendeeBId);

  const handleStatusChange = async (status: MatchStatus) => {
    if (!match || status === match.status) return;
    try {
      await updateMatch.mutateAsync({ matchId: match.id, status });
      toast.success(`Status updated to ${status}.`);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to update status.",
      );
    }
  };

  const handleDelete = async () => {
    if (!match) return;
    try {
      await deleteMatch.mutateAsync(match.id);
      toast.success("Match deleted.");
      setConfirmDelete(false);
      onDeleted();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to delete match.",
      );
    }
  };

  const handleClose = () => {
    setConfirmDelete(false);
    onClose();
  };

  return (
    <>
      {/* Backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/20 backdrop-blur-sm"
          onClick={handleClose}
        />
      )}

      {/* Slide-over */}
      <div
        className={[
          "fixed top-0 right-0 h-full w-[620px] z-50 bg-surface shadow-2xl border-l border-border flex flex-col transition-transform duration-300 ease-out",
          isOpen ? "translate-x-0" : "translate-x-full",
        ].join(" ")}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-border shrink-0">
          <div className="flex items-center gap-2">
            <Zap size={16} className="text-primary" />
            <h2 className="text-base font-semibold text-foreground">
              Match Detail
            </h2>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="text-muted-foreground hover:text-foreground transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-6 space-y-6">
          {match && (
            <>
              {/* Participants */}
              <section>
                <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground mb-3">
                  Participants
                </p>
                <div className="flex items-center gap-3">
                  {/* Giver */}
                  <div className="flex-1 bg-info-bg border border-info-bd rounded-xl p-3">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-info-fg mb-1">
                      Giver
                    </p>
                    <p className="text-sm font-semibold text-foreground leading-tight">
                      {giver?.name ?? "Unknown"}
                    </p>
                    <p className="text-xs text-muted-foreground truncate mt-0.5">
                      {giver?.email ?? "—"}
                    </p>
                    <div className="mt-2">
                      {giver?.onboardingCompleted ? (
                        <Badge variant="success">Joined</Badge>
                      ) : (
                        <Badge variant="warning">Invited</Badge>
                      )}
                    </div>
                  </div>

                  <ArrowRight
                    size={18}
                    className="text-muted-foreground shrink-0"
                  />

                  {/* Receiver */}
                  <div className="flex-1 bg-success-bg border border-success-bd rounded-xl p-3">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-success-fg mb-1">
                      Receiver
                    </p>
                    <p className="text-sm font-semibold text-foreground leading-tight">
                      {receiver?.name ?? "Unknown"}
                    </p>
                    <p className="text-xs text-muted-foreground truncate mt-0.5">
                      {receiver?.email ?? "—"}
                    </p>
                    <div className="mt-2">
                      {receiver?.onboardingCompleted ? (
                        <Badge variant="success">Joined</Badge>
                      ) : (
                        <Badge variant="warning">Invited</Badge>
                      )}
                    </div>
                  </div>
                </div>

                {/* Direction label */}
                <p className="text-xs text-center text-muted-foreground mt-3">
                  <span className="font-medium text-foreground">
                    {giver?.name ?? "Giver"}
                  </span>
                  {" gives to "}
                  <span className="font-medium text-foreground">
                    {receiver?.name ?? "Receiver"}
                  </span>
                </p>
              </section>

              {/* Match info */}
              <section className="bg-surface-2 border border-border rounded-xl px-4 py-3 space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Created</span>
                  <span className="font-medium text-foreground">
                    {format(new Date(match.createdAt), "PPP")}
                  </span>
                </div>
                {match.notifiedAt && (
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">Notified</span>
                    <span className="font-medium text-foreground">
                      {format(new Date(match.notifiedAt), "PPP")}
                    </span>
                  </div>
                )}
                {match.respondedAt && (
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">Responded</span>
                    <span className="font-medium text-foreground">
                      {format(new Date(match.respondedAt), "PPP")}
                    </span>
                  </div>
                )}
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Current status</span>
                  <Badge variant={statusVariant(match.status)}>
                    {match.status}
                  </Badge>
                </div>
              </section>

              {/* Status buttons */}
              <section>
                <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground mb-3">
                  Change Status
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {STATUS_OPTIONS.map((opt) => {
                    const isActive = match.status === opt.value;
                    const isPending = updateMatch.isPending;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        disabled={isActive || isPending}
                        onClick={() => handleStatusChange(opt.value)}
                        className={[
                          "flex flex-col items-start px-3 py-2.5 rounded-xl border text-left transition-all",
                          isActive
                            ? "border-primary bg-primary/5 cursor-default"
                            : "border-border hover:border-primary/40 hover:bg-hover cursor-pointer",
                          isPending && !isActive
                            ? "opacity-50 cursor-not-allowed"
                            : "",
                        ].join(" ")}
                      >
                        <span
                          className={[
                            "text-xs font-semibold",
                            isActive ? "text-primary" : "text-foreground",
                          ].join(" ")}
                        >
                          {opt.label}
                          {isActive && " ✓"}
                        </span>
                        <span className="text-[11px] text-muted-foreground mt-0.5 leading-tight">
                          {opt.description}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Danger zone */}
              <section className="border border-danger-bd bg-danger-bg rounded-xl p-4">
                <p className="text-xs font-semibold uppercase tracking-widest text-danger-fg mb-3">
                  Danger Zone
                </p>
                {confirmDelete ? (
                  <div className="space-y-2">
                    <p className="text-xs text-muted-foreground">
                      This will permanently remove the match. Are you sure?
                    </p>
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        type="button"
                        className="flex-1 text-xs"
                        onClick={() => setConfirmDelete(false)}
                      >
                        Cancel
                      </Button>
                      <button
                        type="button"
                        disabled={deleteMatch.isPending}
                        onClick={handleDelete}
                        className="flex-1 text-xs px-3 py-2 rounded-sm bg-danger-fg text-white font-medium hover:bg-danger-fg/80 transition-colors disabled:opacity-50"
                      >
                        {deleteMatch.isPending ? "Deleting…" : "Yes, delete"}
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="flex items-center gap-2 text-sm text-danger-fg hover:text-danger-fg/80 font-medium transition-colors"
                  >
                    <Trash2 size={14} />
                    Delete Match
                  </button>
                )}
              </section>
            </>
          )}
        </div>
      </div>
    </>
  );
}
