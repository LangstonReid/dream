import { redirect } from "next/navigation";

import { HomeShell } from "@/components/dream/home-shell";
import { MatchesView } from "@/components/dream/matches-view";
import { requirePerson, resolveRoles } from "@/lib/auth/person";
import { loadHome } from "@/lib/services/home.service";

interface PageProps {
  searchParams: Promise<{ event?: string }>;
}

/** Every match across events, with an event filter. */
export default async function HomeMatchesPage({
  searchParams,
}: PageProps): Promise<React.ReactElement> {
  const auth = await requirePerson();
  if (!auth.ok) redirect("/sign-in?next=/home/matches");
  const { event: filter } = await searchParams;
  const [data, roles] = await Promise.all([
    loadHome(auth.person),
    resolveRoles(auth.userId, auth.person.email),
  ]);

  return (
    <HomeShell firstName={data.firstName} isOrganizer={roles.organizer}>
      <MatchesView data={data} filter={filter} base="/home" demo={false} />
    </HomeShell>
  );
}
