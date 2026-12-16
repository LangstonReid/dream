import { notFound } from "next/navigation";

import { EntriesEditor } from "@/components/dream/entries-editor";
import { HomeShell } from "@/components/dream/home-shell";
import { home } from "@/lib/copy/home";
import { DEMO } from "@/lib/copy/landing";
import { demoAttendeeHome } from "@/lib/demo/attendee";
import type { HomeEntry } from "@/lib/services/home.service";

export const dynamic = "force-dynamic";

export default function DemoAttendeeDreamsPage(): React.ReactElement {
  if (!DEMO.enabled) notFound();
  const data = demoAttendeeHome();

  const groups = new Map<
    string,
    { name: string; eventId: string | null; entries: HomeEntry[] }
  >();
  for (const e of data.entries) {
    const key = e.eventId ?? "none";
    const g = groups.get(key) ?? {
      name: e.eventName ?? "Not tied to an event",
      eventId: e.eventId,
      entries: [],
    };
    g.entries.push(e);
    groups.set(key, g);
  }

  return (
    <HomeShell firstName={data.firstName} isOrganizer={false}>
      <h1 className="font-display text-[36px] leading-[1.05] tracking-[-0.01em] text-foreground">
        {home.nav.entries}
      </h1>
      <div data-tour="entries">
        <EntriesEditor groups={[...groups.values()]} />
      </div>
    </HomeShell>
  );
}
