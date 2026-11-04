import { notFound } from "next/navigation";

import { HomeShell } from "@/components/dream/home-shell";
import { MatchesView } from "@/components/dream/matches-view";
import { DEMO } from "@/lib/copy/landing";
import { demoAttendeeHome } from "@/lib/demo/attendee";

export const dynamic = "force-dynamic";

interface PageProps {
  searchParams: Promise<{ event?: string }>;
}

export default async function DemoAttendeeMatchesPage({
  searchParams,
}: PageProps): Promise<React.ReactElement> {
  if (!DEMO.enabled) notFound();
  const { event: filter } = await searchParams;
  const data = demoAttendeeHome();
  return (
    <HomeShell firstName={data.firstName} isOrganizer={false}>
      <MatchesView data={data} filter={filter} base="/demo/attendee" demo />
    </HomeShell>
  );
}
