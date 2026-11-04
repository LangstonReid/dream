import type { Metadata } from "next";

import { HomeBaseProvider } from "@/components/dream/home-base";

export const metadata: Metadata = {
  title: "Demo · Dream",
  robots: { index: false, follow: false },
};

/** The read-only demo of the attendee Home, on sample data. */
export default function DemoAttendeeLayout({
  children,
}: {
  children: React.ReactNode;
}): React.ReactElement {
  return (
    <HomeBaseProvider base="/demo/attendee" demo>
      {children}
    </HomeBaseProvider>
  );
}
