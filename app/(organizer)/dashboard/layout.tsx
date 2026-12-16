import { cookies } from "next/headers";
import type { ReactNode } from "react";

import { DemoTour } from "@/components/organisms/demo-tour/demo-tour";
import { DashboardLayout } from "@/components/templates/dashboard-layout/dashboard-layout";
import { getSessionUser, resolveRoles } from "@/lib/auth/person";
import { home } from "@/lib/copy/home";
import { DEMO_COOKIE, demoEnabled, isDemoCookie } from "@/lib/demo/mode";
import { AppearanceProvider } from "@/lib/organizer/appearance";
import { DemoModeProvider } from "@/lib/organizer/demo-context";
import { AttendeeRoleProvider } from "@/lib/organizer/roles-context";

/** Only an organizer who is also an attendee has a Home to switch to. */
async function isAlsoAttendee(): Promise<boolean> {
  try {
    const user = await getSessionUser();
    if (!user) return false;
    return (await resolveRoles(user.id, user.email)).attendee;
  } catch {
    return false;
  }
}

export default async function Layout({
  children,
}: {
  children: ReactNode;
}): Promise<React.ReactElement> {
  const isAttendee = await isAlsoAttendee();
  const demo =
    demoEnabled() && isDemoCookie((await cookies()).get(DEMO_COOKIE)?.value);
  return (
    <AttendeeRoleProvider isAttendee={isAttendee}>
      <DemoModeProvider demo={demo}>
        <AppearanceProvider>
          {/* data-dream-org puts the portal in the Dream brand (globals.css). */}
          <div data-dream-org="">
            {demo ? (
              <p className="bg-primary-tint px-5 py-2 text-center text-[13px] text-primary">
                {home.demo.banner}
              </p>
            ) : null}
            <DashboardLayout pageTitle="Dashboard">{children}</DashboardLayout>
            {demo ? <DemoTour /> : null}
          </div>
        </AppearanceProvider>
      </DemoModeProvider>
    </AttendeeRoleProvider>
  );
}
