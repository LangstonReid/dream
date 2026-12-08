import Link from "next/link";
import { eventClosed } from "@/lib/copy/event-closed";

/**
 * What a person sees on the join or invite link of an event the organizer has
 * closed (FR-EVT-6). It says plainly that the event is closed and that
 * anything already saved is still theirs (FR-EVT-8). The event name is shown
 * so they know they are on the right link.
 */
export function ClosedEventScreen({
  eventName,
}: {
  eventName: string;
}): React.ReactElement {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-6">
      <div className="w-full max-w-md rounded-lg border border-border bg-surface p-8 text-center">
        <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          {eventName}
        </p>
        <h1 className="mt-3 text-xl font-bold text-foreground">
          {eventClosed.page.title}
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
          {eventClosed.page.body}
        </p>
        <Link
          href="/"
          className="mt-6 inline-block text-sm text-primary hover:underline"
        >
          {eventClosed.page.action}
        </Link>
      </div>
    </div>
  );
}
