"use client";

import { useState } from "react";
import Link from "next/link";
import { format } from "date-fns";
import { Trash2 } from "lucide-react";

import { Badge } from "@/components/atoms/badge";
import { Button } from "@/components/atoms/button";
import { useDeleteEvent } from "@/lib/hooks/use-events";
import type { Event } from "@/types/entities";

interface EventsTableProps {
  events: Event[];
  onCreateClick?: () => void;
}

export function EventsTable({ events, onCreateClick }: EventsTableProps): React.ReactElement {
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const { mutate: deleteEvent, isPending } = useDeleteEvent();

  function handleDelete(id: string) {
    deleteEvent(id, {
      onSuccess: () => setConfirmingId(null),
    });
  }

  if (events.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center p-12 border border-dashed border-border rounded-xl bg-white">
        <p className="text-muted-foreground mb-4">No events found.</p>
        <Button variant="primary" onClick={onCreateClick}>Create your first event</Button>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse">
        <thead>
          <tr className="border-b border-border bg-white">
            <th className="px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Event Name
            </th>
            <th className="px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Status
            </th>
            <th className="px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Created At
            </th>
            <th className="px-6 py-4 text-right text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Actions
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {events.map((event) => {
            const isConfirming = confirmingId === event.id;
            const isDeleting = isPending && isConfirming;

            return (
              <tr key={event.id} className="group hover:bg-black/[0.01] transition-colors">
                <td className="px-6 py-4 whitespace-nowrap">
                  <div className="text-sm font-medium text-foreground">{event.name}</div>
                  {event.category && (
                    <div className="text-xs text-muted-foreground">{event.category}</div>
                  )}
                </td>
                <td className="px-6 py-4 whitespace-nowrap">
                  <Badge variant={event.status === "active" ? "success" : "warning"}>
                    {event.status}
                  </Badge>
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-muted-foreground">
                  {format(new Date(event.createdAt), "MMM d, yyyy")}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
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
                          className="text-primary hover:text-primary/80 transition-colors"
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
