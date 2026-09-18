import { redirect } from "next/navigation";

import { EntriesEditor } from "@/components/dream/entries-editor";
import { HomeShell } from "@/components/dream/home-shell";
import { requirePerson, resolveRoles } from "@/lib/auth/person";
import { home } from "@/lib/copy/home";
import { loadHome } from "@/lib/services/home.service";

/** Every dream and give, grouped by event, editable. */
export default async function HomeDreamsPage(): Promise<React.ReactElement> {
  const auth = await requirePerson();
  if (!auth.ok) redirect("/sign-in?next=/home/dreams");
  const [data, roles] = await Promise.all([
    loadHome(auth.person),
    resolveRoles(auth.userId, auth.person.email),
  ]);

  const groups = new Map<
    string,
    { name: string; eventId: string | null; entries: typeof data.entries }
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
    <HomeShell firstName={data.firstName} isOrganizer={roles.organizer}>
      <h1 className="font-display text-[36px] leading-[1.05] tracking-[-0.01em] text-foreground">
        {home.nav.entries}
      </h1>
      <EntriesEditor groups={[...groups.values()]} />
    </HomeShell>
  );
}
