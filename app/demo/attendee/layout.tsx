import type { Metadata } from "next";

import { dreamFontClass } from "@/components/dream/dream-fonts";
import { DreamScope } from "@/components/dream/dream-scope";
import { HomeBaseProvider } from "@/components/dream/home-base";
import { DemoTour } from "@/components/organisms/demo-tour/demo-tour";

export const metadata: Metadata = {
  title: "Demo · Dream",
  robots: { index: false, follow: false },
};

/**
 * The read-only demo of the attendee Home, on sample data. It wears the same
 * Dream brand scope as the real Home in app/(dream)/layout.tsx.
 */
export default function DemoAttendeeLayout({
  children,
}: {
  children: React.ReactNode;
}): React.ReactElement {
  return (
    <div className={`dream min-h-screen ${dreamFontClass}`}>
      <DreamScope className="min-h-screen">
        <HomeBaseProvider base="/demo/attendee" demo>
          {children}
          <DemoTour />
        </HomeBaseProvider>
      </DreamScope>
    </div>
  );
}
