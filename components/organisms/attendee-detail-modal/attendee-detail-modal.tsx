"use client";

import { useEffect, useState } from "react";
import { X, Sparkles, Heart } from "lucide-react";
import { format } from "date-fns";

import { Badge } from "@/components/atoms/badge";
import type { Attendee, Dream, Give } from "@/types/entities";

interface AttendeeDetail {
  attendee: Attendee;
  dreams: Dream[];
  gives: Give[];
}

interface AttendeeDetailModalProps {
  attendeeId: string | null;
  eventId: string;
  onClose: () => void;
}

export function AttendeeDetailModal({
  attendeeId,
  eventId,
  onClose,
}: AttendeeDetailModalProps) {
  const [detail, setDetail] = useState<AttendeeDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!attendeeId) {
      setDetail(null);
      return;
    }
    setLoading(true);
    setError(null);
    setDetail(null);
    fetch(`/api/events/${eventId}/attendees/${attendeeId}`)
      .then((r) => r.json())
      .then((json) => {
        if (json.success) setDetail(json.data);
        else setError(json.message ?? "Failed to load attendee details.");
      })
      .catch(() => setError("Failed to load attendee details."))
      .finally(() => setLoading(false));
  }, [attendeeId, eventId]);

  const isOpen = !!attendeeId;

  return (
    <>
      {/* Backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/20 backdrop-blur-sm"
          onClick={onClose}
        />
      )}

      {/* Slide-over */}
      <div
        className={[
          "fixed top-0 right-0 h-full w-96 z-50 bg-white shadow-2xl border-l border-border flex flex-col transition-transform duration-300 ease-out",
          isOpen ? "translate-x-0" : "translate-x-full",
        ].join(" ")}
      >
        {/* Header */}
        <div className="flex items-start justify-between px-6 py-5 border-b border-border shrink-0">
          {loading || !detail ? (
            <div className="space-y-2 flex-1">
              <div className="h-4 w-32 bg-black/[0.06] rounded animate-pulse" />
              <div className="h-3 w-44 bg-black/[0.04] rounded animate-pulse" />
            </div>
          ) : (
            <div className="flex-1 min-w-0">
              <h2 className="text-base font-semibold text-foreground truncate">
                {detail.attendee.name}
              </h2>
              <p className="text-xs text-muted-foreground truncate mt-0.5">
                {detail.attendee.email}
              </p>
              <p className="text-xs mt-2">
                {detail.attendee.onboardingCompleted && detail.attendee.onboardingCompletedAt ? (
                  <span className="text-green-600 font-medium">
                    Joined {format(new Date(detail.attendee.onboardingCompletedAt), "PPP")}
                  </span>
                ) : (
                  <span className="text-muted-foreground italic">
                    Invited — not yet joined
                  </span>
                )}
              </p>
            </div>
          )}
          <button
            type="button"
            onClick={onClose}
            className="ml-4 shrink-0 text-muted-foreground hover:text-foreground transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-6 space-y-8">
          {error && (
            <p className="text-sm text-destructive bg-destructive/10 border border-destructive/20 rounded-lg px-4 py-3">
              {error}
            </p>
          )}

          {/* Dreams */}
          <section>
            <div className="flex items-center gap-2 mb-3">
              <Sparkles size={14} className="text-primary" />
              <h3 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                Dreams
              </h3>
            </div>
            {loading ? (
              <SkeletonCards />
            ) : !detail ? null : detail.dreams.length === 0 ? (
              <p className="text-xs text-muted-foreground italic">
                No dreams submitted yet.
              </p>
            ) : (
              <div className="space-y-2">
                {detail.dreams.map((d) => (
                  <div
                    key={d.id}
                    className="bg-black/[0.03] border border-border rounded-xl px-4 py-3"
                  >
                    <p className="text-sm text-foreground leading-snug mb-1.5">
                      {d.description}
                    </p>
                    {d.category && (
                      <Badge variant="primary" className="text-[10px]">
                        {d.category}
                      </Badge>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Gives */}
          <section>
            <div className="flex items-center gap-2 mb-3">
              <Heart size={14} className="text-primary" />
              <h3 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                Gives
              </h3>
            </div>
            {loading ? (
              <SkeletonCards />
            ) : !detail ? null : detail.gives.length === 0 ? (
              <p className="text-xs text-muted-foreground italic">
                No gives submitted yet.
              </p>
            ) : (
              <div className="space-y-2">
                {detail.gives.map((g) => (
                  <div
                    key={g.id}
                    className="bg-black/[0.03] border border-border rounded-xl px-4 py-3"
                  >
                    <p className="text-sm text-foreground leading-snug mb-1.5">
                      {g.description}
                    </p>
                    {g.category && (
                      <Badge variant="success" className="text-[10px]">
                        {g.category}
                      </Badge>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </>
  );
}

function SkeletonCards() {
  return (
    <div className="space-y-2">
      {[1, 2].map((i) => (
        <div
          key={i}
          className="h-16 bg-black/[0.04] border border-border rounded-xl animate-pulse"
        />
      ))}
    </div>
  );
}
