"use client";

import Link from "next/link";
import { format } from "date-fns";
import { Badge } from "@/components/atoms/badge";
import { Button } from "@/components/atoms/button";
import type { Event } from "@/types/entities";

interface EventsTableProps {
  events: Event[];
  onCreateClick?: () => void;
}

export function EventsTable({ events, onCreateClick }: EventsTableProps): React.ReactElement {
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
          {events.map((event) => (
            <tr
              key={event.id}
              className="group hover:bg-white transition-colors"
            >
              <td className="px-6 py-4 whitespace-nowrap">
                <div className="text-sm font-medium text-foreground">
                  {event.name}
                </div>
                {event.category && (
                  <div className="text-xs text-muted-foreground">
                    {event.category}
                  </div>
                )}
              </td>
              <td className="px-6 py-4 whitespace-nowrap">
                <Badge
                  variant={event.status === "active" ? "success" : "warning"}
                >
                  {event.status}
                </Badge>
              </td>
              <td className="px-6 py-4 whitespace-nowrap text-sm text-muted-foreground">
                {format(new Date(event.createdAt), "MMM d, yyyy")}
              </td>
              <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                <Link
                  href={`/dashboard/events/${event.id}`}
                  className="text-primary hover:text-primary/80 transition-colors"
                >
                  Manage
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
