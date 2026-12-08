import { redirect } from "next/navigation";

import { HomeShell } from "@/components/dream/home-shell";
import { HomeView } from "@/components/dream/home-view";
import { requirePerson, resolveRoles } from "@/lib/auth/person";
import { loadHome } from "@/lib/services/home.service";

interface PageProps {
  searchParams: Promise<{ from?: string }>;
}

export default async function HomePage({
  searchParams,
}: PageProps): Promise<React.ReactElement> {
  const auth = await requirePerson();
  if (!auth.ok) redirect("/sign-in?next=/home");
  const { from } = await searchParams;
  const [data, roles] = await Promise.all([
    loadHome(auth.person),
    resolveRoles(auth.userId, auth.person.email),
  ]);
  const fromEvent = from
    ? (data.events.find((e) => e.id === from) ?? null)
    : null;

  return (
    <HomeShell firstName={data.firstName} isOrganizer={roles.organizer}>
      <HomeView
        data={data}
        showHandoff={!auth.person.home_intro_seen_at}
        fromEvent={
          fromEvent
            ? { name: fromEvent.name, organizerName: fromEvent.organizerName }
            : null
        }
        email={auth.person.email}
      />
    </HomeShell>
  );
}
