"use client";

import { useQuery } from "@tanstack/react-query";
import {
  AlertCircle,
  Gift,
  Mail,
  Phone,
  Send,
  Sparkles,
  Star,
  Trash2,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import type { MatchDetailResponse } from "@/app/api/events/[id]/admin/matches/[matchId]/detail/route";
import { Avatar } from "@/components/atoms/avatar";
import { Button } from "@/components/atoms/button";
import { Modal } from "@/components/atoms/modal";
import {
  useDeleteAdminMatch,
  useNotifyAdminMatch,
} from "@/lib/hooks/use-admin";
import type { ApiResponse } from "@/types";

interface MatchDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  eventId: string;
  matchId: string | null;
}

async function fetchDetail(
  eventId: string,
  matchId: string,
): Promise<MatchDetailResponse> {
  const res = await fetch(
    `/api/events/${eventId}/admin/matches/${matchId}/detail`,
  );
  const json = (await res.json()) as ApiResponse<MatchDetailResponse>;
  if (!json.success || !json.data) {
    throw new Error(json.message ?? "Failed to load match detail");
  }
  return json.data;
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function readableOccupation(value: string | null): string | null {
  if (!value) return null;
  return value.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { label: string; classes: string }> = {
    pending: {
      label: "Pending",
      classes: "bg-amber-500/10 text-amber-700 border-amber-500/30",
    },
    notified: {
      label: "Notified",
      classes: "bg-blue-500/10 text-blue-700 border-blue-500/30",
    },
    accepted: {
      label: "Accepted",
      classes: "bg-green-500/10 text-green-700 border-green-500/30",
    },
    unlocked: {
      label: "Unlocked",
      classes: "bg-green-500/10 text-green-700 border-green-500/30",
    },
    declined: {
      label: "Declined",
      classes: "bg-red-500/10 text-red-700 border-red-500/30",
    },
    deleted: {
      label: "Removed",
      classes: "bg-black/5 text-muted-foreground border-black/10",
    },
  };
  const cfg = map[status] ?? {
    label: status,
    classes: "bg-black/5 text-muted-foreground border-black/10",
  };
  return (
    <span
      className={[
        "inline-flex items-center text-xs font-medium px-2.5 py-0.5 rounded-full border",
        cfg.classes,
      ].join(" ")}
    >
      {cfg.label}
    </span>
  );
}

interface ProfilePanelProps {
  side: "giver" | "receiver";
  attendee: MatchDetailResponse["giver"];
}

function ProfilePanel({ side, attendee }: ProfilePanelProps) {
  const isGiver = side === "giver";
  const stripe = isGiver
    ? "border-orange-200 bg-orange-50/50"
    : "border-blue-200 bg-blue-50/50";
  const labelColor = isGiver ? "text-orange-700" : "text-blue-700";
  return (
    <div className={["rounded-xl border-2 p-4", stripe].join(" ")}>
      <div
        className={[
          "inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest mb-3",
          labelColor,
        ].join(" ")}
      >
        {isGiver ? <Gift size={11} /> : <Star size={11} />}
        {isGiver ? "Giver" : "Receiver"}
      </div>
      <div className="flex items-start gap-3">
        {attendee.photoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={attendee.photoUrl}
            alt={attendee.name}
            className="w-12 h-12 rounded-full object-cover border-2 border-white shadow shrink-0"
          />
        ) : (
          <div className="w-12 h-12 rounded-full overflow-hidden border-2 border-white shadow shrink-0">
            <Avatar
              email={attendee.email}
              size="md"
              className="w-full h-full"
            />
          </div>
        )}
        <div className="min-w-0 flex-1">
          <p className="font-bold text-foreground text-sm leading-tight truncate">
            {attendee.name}
          </p>
          {readableOccupation(attendee.occupation) && (
            <p className="text-xs text-muted-foreground mt-0.5">
              {readableOccupation(attendee.occupation)}
            </p>
          )}
        </div>
      </div>
      <div className="mt-3 space-y-1.5">
        <a
          href={`mailto:${attendee.email}`}
          className="flex items-center gap-1.5 text-xs text-primary hover:underline font-medium"
        >
          <Mail size={11} className="shrink-0" />
          {attendee.email}
        </a>
        {attendee.phone && (
          <a
            href={`tel:${attendee.phone.replace(/\s+/g, "")}`}
            className="flex items-center gap-1.5 text-xs text-primary hover:underline font-medium"
          >
            <Phone size={11} className="shrink-0" />
            {attendee.phone}
          </a>
        )}
      </div>
    </div>
  );
}

export function MatchDetailModal({
  isOpen,
  onClose,
  eventId,
  matchId,
}: MatchDetailModalProps): React.ReactElement {
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["match-detail", eventId, matchId],
    queryFn: () => fetchDetail(eventId, matchId as string),
    enabled: isOpen && !!matchId,
  });

  const notify = useNotifyAdminMatch(eventId);
  const remove = useDeleteAdminMatch(eventId);

  const [confirmDelete, setConfirmDelete] = useState(false);

  async function handleRenotify() {
    if (!matchId) return;
    try {
      const result = await notify.mutateAsync(matchId);
      toast.success(result.message);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to resend match email.",
      );
    }
  }

  async function handleDelete() {
    if (!matchId) return;
    if (!confirmDelete) {
      setConfirmDelete(true);
      setTimeout(() => setConfirmDelete(false), 4000);
      return;
    }
    try {
      await remove.mutateAsync(matchId);
      toast.success("Match removed.");
      setConfirmDelete(false);
      onClose();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to remove match.",
      );
    }
  }

  const canRenotify =
    data?.match.status === "pending" || data?.match.status === "notified";

  return (
    <Modal
      isOpen={isOpen}
      onClose={() => {
        setConfirmDelete(false);
        onClose();
      }}
      title="Match Detail"
      maxWidth="max-w-2xl"
    >
      {isLoading || !data ? (
        isError ? (
          <div className="flex items-start gap-2 px-4 py-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-sm">
            <AlertCircle size={15} className="shrink-0 mt-px" />
            {error instanceof Error ? error.message : "Could not load match."}
          </div>
        ) : (
          <div className="space-y-3 animate-pulse">
            <div className="h-20 bg-black/5 rounded-xl" />
            <div className="h-24 bg-black/5 rounded-xl" />
            <div className="h-24 bg-black/5 rounded-xl" />
          </div>
        )
      ) : (
        <div className="space-y-5">
          {/* Status + dates */}
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2 flex-wrap">
              <StatusBadge status={data.match.status} />
              <span className="text-xs text-muted-foreground">
                Created {formatDate(data.match.createdAt)}
              </span>
            </div>
          </div>

          {/* The exchange — what's being given for what dream */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="rounded-xl border border-orange-200/70 bg-orange-50/40 p-4">
              <p className="text-[10px] font-bold uppercase tracking-widest text-orange-700 mb-1.5 inline-flex items-center gap-1.5">
                <Gift size={11} />
                Give
              </p>
              {data.give ? (
                <>
                  <p className="text-sm text-foreground leading-snug">
                    {data.give.description}
                  </p>
                  {data.give.category && (
                    <span className="inline-flex items-center text-[10px] font-medium px-2 py-0.5 rounded-full bg-orange-500/10 text-orange-700 mt-2">
                      {data.give.category}
                    </span>
                  )}
                </>
              ) : (
                <p className="text-xs text-muted-foreground italic">
                  This Give was removed by the attendee. The match has been
                  marked stale.
                </p>
              )}
            </div>
            <div className="rounded-xl border border-blue-200/70 bg-blue-50/40 p-4">
              <p className="text-[10px] font-bold uppercase tracking-widest text-blue-700 mb-1.5 inline-flex items-center gap-1.5">
                <Sparkles size={11} />
                Dream
              </p>
              {data.dream ? (
                <>
                  <p className="text-sm text-foreground leading-snug">
                    {data.dream.description}
                  </p>
                  {data.dream.category && (
                    <span className="inline-flex items-center text-[10px] font-medium px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-700 mt-2">
                      {data.dream.category}
                    </span>
                  )}
                </>
              ) : (
                <p className="text-xs text-muted-foreground italic">
                  This Dream was removed by the attendee. The match has been
                  marked stale.
                </p>
              )}
            </div>
          </div>

          {/* Profiles */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <ProfilePanel side="giver" attendee={data.giver} />
            <ProfilePanel side="receiver" attendee={data.receiver} />
          </div>

          {/* Lifecycle timestamps */}
          {(data.match.notifiedAt ||
            data.match.respondedAt ||
            data.match.unlockedAt) && (
            <div className="bg-black/[0.02] border border-border rounded-xl p-3 text-xs text-muted-foreground space-y-1">
              {data.match.notifiedAt && (
                <p>Notified {formatDate(data.match.notifiedAt)}</p>
              )}
              {data.match.respondedAt && (
                <p>Responded {formatDate(data.match.respondedAt)}</p>
              )}
              {data.match.unlockedAt && (
                <p>Unlocked {formatDate(data.match.unlockedAt)}</p>
              )}
            </div>
          )}

          {/* Actions */}
          <div className="flex items-center justify-between gap-2 pt-2 border-t border-border flex-wrap">
            <Button
              variant="outline"
              onClick={handleDelete}
              disabled={remove.isPending}
              className={[
                "inline-flex items-center gap-1.5",
                confirmDelete
                  ? "border-red-500/40 text-red-600 hover:bg-red-500/5"
                  : "",
              ].join(" ")}
            >
              <Trash2 size={14} />
              {remove.isPending
                ? "Removing…"
                : confirmDelete
                  ? "Tap again to confirm"
                  : "Delete match"}
            </Button>
            <div className="flex items-center gap-2">
              <Button variant="outline" onClick={onClose}>
                Close
              </Button>
              {canRenotify && (
                <Button
                  variant="primary"
                  onClick={handleRenotify}
                  disabled={notify.isPending}
                  className="inline-flex items-center gap-1.5"
                >
                  <Send size={14} />
                  {notify.isPending ? "Sending…" : "Re-notify"}
                </Button>
              )}
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
}
