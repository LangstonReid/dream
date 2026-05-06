"use client";

import { useState } from "react";
import Link from "next/link";
import { format } from "date-fns";
import { Trash2, MapPin, Calendar, Users, ImageIcon } from "lucide-react";

import { Badge } from "@/components/atoms/badge";
import { Button } from "@/components/atoms/button";
import { useDeleteEvent } from "@/lib/hooks/use-events";
import type { Event } from "@/types/entities";

interface EventsTableProps {
  events: Event[];
  onCreateClick?: () => void;
}

export function EventsTable({
  events,
  onCreateClick,
}: EventsTableProps): React.ReactElement {
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const { mutate: deleteEvent, isPending } = useDeleteEvent();

  function handleDelete(id: string) {
    deleteEvent(id, { onSuccess: () => setConfirmingId(null) });
  }

  if (events.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center p-12 border border-dashed border-border rounded-xl bg-white">
        <p className="text-muted-foreground mb-4">No events found.</p>
        <Button variant="primary" onClick={onCreateClick}>
          Create your first event
        </Button>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse">
        <thead>
          <tr className="border-b border-border bg-black/[0.01]">
            <th className="px-5 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Event
            </th>
            <th className="px-5 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Date &amp; Location
            </th>
            <th className="px-5 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Capacity
            </th>
            <th className="px-5 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Status
            </th>
            <th className="px-5 py-3.5 text-right text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Actions
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {events.map((event) => {
            const isConfirming = confirmingId === event.id;
            const isDeleting = isPending && isConfirming;

            return (
              <tr
                key={event.id}
                className="group hover:bg-black/[0.01] transition-colors"
              >
                {/* ── Event cell ─────────────────────────────── */}
                <td className="px-5 py-4">
                  <div className="flex items-center gap-3 min-w-0">
                    {/* Thumbnail */}
                    {event.coverImageUrl ? (
                      <img
                        src={event.coverImageUrl}
                        alt={event.name}
                        className="w-11 h-11 rounded-lg object-cover shrink-0 border border-border/50"
                      />
                    ) : (
                      <div
                        className="w-11 h-11 rounded-lg shrink-0 flex items-center justify-center border border-border/50"
                        style={{
                          backgroundColor: event.accentColor
                            ? `${event.accentColor}18`
                            : undefined,
                        }}
                      >
                        <ImageIcon
                          size={14}
                          className="text-muted-foreground/40"
                        />
                      </div>
                    )}

                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-foreground truncate">
                        {event.name}
                      </p>
                      {event.hostName && (
                        <p className="text-xs text-muted-foreground truncate">
                          by {event.hostName}
                        </p>
                      )}
                      {event.category && (
                        <p className="text-xs text-muted-foreground/60 truncate">
                          {event.category}
                        </p>
                      )}
                    </div>
                  </div>
                </td>

                {/* ── Date & Location ─────────────────────────── */}
                <td className="px-5 py-4">
                  <div className="space-y-1">
                    {event.eventDate ? (
                      <div className="flex items-center gap-1.5 text-xs text-foreground">
                        <Calendar
                          size={11}
                          className="text-muted-foreground/50 shrink-0"
                        />
                        {format(new Date(event.eventDate), "MMM d, yyyy")}
                      </div>
                    ) : (
                      <div className="flex items-center gap-1.5 text-xs text-muted-foreground/50">
                        <Calendar size={11} className="shrink-0" />
                        <span className="italic">No date set</span>
                      </div>
                    )}
                    {event.location ? (
                      <div className="flex items-center gap-1.5 text-xs text-muted-foreground truncate max-w-[180px]">
                        <MapPin size={11} className="shrink-0" />
                        {event.location}
                      </div>
                    ) : (
                      <div className="flex items-center gap-1.5 text-xs text-muted-foreground/40">
                        <MapPin size={11} className="shrink-0" />
                        <span className="italic">No location</span>
                      </div>
                    )}
                  </div>
                </td>

                {/* ── Capacity ────────────────────────────────── */}
                <td className="px-5 py-4 whitespace-nowrap">
                  <div className="flex items-center gap-1.5 text-sm text-foreground">
                    <Users
                      size={13}
                      className="text-muted-foreground/50 shrink-0"
                    />
                    {event.attendeeCap ? (
                      event.attendeeCap.toLocaleString()
                    ) : (
                      <span className="text-muted-foreground/50 text-xs italic">
                        Unlimited
                      </span>
                    )}
                  </div>
                </td>

                {/* ── Status ──────────────────────────────────── */}
                <td className="px-5 py-4 whitespace-nowrap">
                  <div className="flex flex-col gap-1">
                    <Badge
                      variant={
                        event.status === "active" ? "success" : "warning"
                      }
                    >
                      {event.status}
                    </Badge>
                    <Badge
                      variant={event.paymentCompleted ? "success" : "warning"}
                    >
                      {event.paymentCompleted ? "Paid" : "Unpaid"}
                    </Badge>
                  </div>
                </td>

                {/* ── Actions ─────────────────────────────────── */}
                <td className="px-5 py-4 whitespace-nowrap text-right text-sm font-medium">
                  <div className="flex items-center justify-end gap-3">
                    {isConfirming ? (
                      <>
                        <button
                          type="button"
                          onClick={() => setConfirmingId(null)}
                          className="text-xs text-muted-foreground hover:text-foreground transition-colors"
                          disabled={isDeleting}
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(event.id)}
                          disabled={isDeleting}
                          className="text-xs font-semibold text-red-600 hover:text-red-700 transition-colors disabled:opacity-50"
                        >
                          {isDeleting ? "Deleting…" : "Confirm Delete"}
                        </button>
                      </>
                    ) : (
                      <>
                        <Link
                          href={`/dashboard/events/${event.id}`}
                          className="text-primary hover:text-primary/80 transition-colors text-sm"
                        >
                          Manage
                        </Link>
                        <button
                          type="button"
                          onClick={() => setConfirmingId(event.id)}
                          className="text-muted-foreground hover:text-red-500 transition-colors opacity-0 group-hover:opacity-100"
                          title="Delete event"
                        >
                          <Trash2 size={15} />
                        </button>
                      </>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
