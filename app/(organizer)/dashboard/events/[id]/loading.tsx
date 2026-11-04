import { eventsIndex } from "@/lib/copy/dashboard";

/**
 * Shown the moment an organizer opens Overview, Attendees, Matches, Analytics
 * or any other screen of an event, while the screen itself loads. Without it
 * a click showed nothing until the new page was ready.
 */
export default function EventScreenLoading(): React.ReactElement {
  return (
    <output
      aria-busy="true"
      aria-label={eventsIndex.loading}
      className="block animate-pulse px-5 py-8 motion-reduce:animate-none sm:px-8"
    >
      <span className="sr-only">{eventsIndex.loading}</span>
      <div className="mx-auto max-w-[1100px]">
        <div className="h-8 w-1/3 max-w-[320px] bg-surface-3" />
        <div className="mt-3 h-4 w-1/4 max-w-[220px] bg-surface-3" />
        <div className="mt-8 grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(280px,1fr)]">
          <div className="h-56 rounded-lg bg-surface-3" />
          <div className="h-56 rounded-lg bg-surface-3" />
        </div>
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          <div className="h-28 rounded-lg bg-surface-3" />
          <div className="h-28 rounded-lg bg-surface-3" />
          <div className="h-28 rounded-lg bg-surface-3" />
        </div>
      </div>
    </output>
  );
}
