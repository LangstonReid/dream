import { HomeShell } from "@/components/dream/home-shell";
import { home } from "@/lib/copy/home";

/**
 * Shown the moment any Home screen is opened, while the server works out the
 * real page. The top bar stays, so a click answers straight away instead of
 * the app looking stuck. Covers Home, Matches, Messages, Dreams, Account and
 * each event page.
 */
export default function HomeLoading(): React.ReactElement {
  return (
    <HomeShell firstName="" isOrganizer={false}>
      <output
        aria-busy="true"
        aria-label={home.loading.label}
        className="block animate-pulse motion-reduce:animate-none"
      >
        <span className="sr-only">{home.loading.label}</span>
        <div className="mb-6 border-b border-border pb-6">
          <div className="h-3 w-16 bg-surface-3" />
          <div className="mt-4 h-10 w-2/3 max-w-[480px] bg-surface-3" />
          <div className="mt-4 h-4 w-1/3 max-w-[260px] bg-surface-3" />
        </div>
        <div className="mb-6 h-12 w-full border border-border bg-surface" />
        <div className="grid gap-4 md:grid-cols-2">
          <div className="h-44 rounded-lg bg-surface-3" />
          <div className="h-44 rounded-lg bg-surface-3" />
          <div className="h-44 rounded-lg bg-surface-3" />
          <div className="h-44 rounded-lg bg-surface-3" />
        </div>
      </output>
    </HomeShell>
  );
}
