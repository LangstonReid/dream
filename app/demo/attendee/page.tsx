import { notFound } from "next/navigation";

import { HomeShell } from "@/components/dream/home-shell";
import { HomeView } from "@/components/dream/home-view";
import { DEMO } from "@/lib/copy/landing";
import { demoAttendeeHome } from "@/lib/demo/attendee";

export const dynamic = "force-dynamic";

export default function DemoAttendeeHomePage(): React.ReactElement {
  if (!DEMO.enabled) notFound();
  const data = demoAttendeeHome();
  return (
    <HomeShell firstName={data.firstName} isOrganizer={false}>
      <HomeView
        data={data}
        showHandoff={false}
        fromEvent={null}
        email={data.person.email}
      />
    </HomeShell>
  );
}
