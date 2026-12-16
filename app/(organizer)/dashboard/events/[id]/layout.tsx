"use client";

import { useParams, usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { EventWorkspaceHeader } from "@/components/organisms/event-workspace-header/event-workspace-header";
import {
  type EventHeaderTab,
  OrganizerEventHeader,
} from "@/components/organisms/organizer-event-header/organizer-event-header";
import { useAttendees } from "@/lib/hooks/use-attendees";
import { useDreamsByEvent } from "@/lib/hooks/use-dreams";
import { useEvent } from "@/lib/hooks/use-events";
import { useGivesByEvent } from "@/lib/hooks/use-gives";
import { useMatchesByEvent } from "@/lib/hooks/use-matches";

/** Which header tab a path belongs to. Other paths show no tabs. */
function tabForPath(pathname: string, eventId: string): EventHeaderTab | null {
  const base = `/dashboard/events/${eventId}`;
  if (pathname === base) return "overview";
  if (pathname === `${base}/analytics`) return "analytics";
  if (pathname === `${base}/members`) return "attendees";
  if (pathname === `${base}/matches`) return "matches";
  if (pathname === `${base}/dreams`) return "dreams";
  if (pathname === `${base}/gives`) return "gives";
  return null;
}

/**
 * The event header lives here, once, so switching tabs changes only what is
 * under it. Each tab used to draw its own header, which tore the whole page
 * down and rebuilt it on every click.
 *
 * The lists the other tabs need are requested here as well. They fill the
 * shared cache while the organizer reads the first screen, so a tab opens with
 * its data already in hand.
 */
export default function EventLayout({
  children,
}: {
  children: ReactNode;
}): React.ReactElement {
  const { id } = useParams<{ id: string }>();
  const pathname = usePathname();
  const { data: event } = useEvent(id);

  useAttendees(id);
  useMatchesByEvent(id);
  useDreamsByEvent(id);
  useGivesByEvent(id);

  const tab = tabForPath(pathname, id);

  return (
    <>
      {event && tab ? (
        <>
          {/* Phones and tablets: the compact sticky header with the page menu. */}
          <OrganizerEventHeader
            eventId={id}
            eventName={event.name}
            status={event.status}
            activeTab={tab}
          />
          {/* Large screens: the workspace header; the sidebar holds the pages. */}
          <EventWorkspaceHeader event={event} showStats={tab === "overview"} />
        </>
      ) : null}
      {children}
    </>
  );
}
