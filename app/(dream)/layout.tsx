import type { Metadata } from "next";

import { dreamFontClass } from "@/components/dream/dream-fonts";

export const metadata: Metadata = {
  title: "Dream",
  description: "Your dreams, your gives, and the people who can help.",
};

/**
 * Everything an attendee sees after onboarding, and the one sign-in for
 * everyone, renders inside the Dream brand scope. See `.dream` in
 * app/globals.css. Organizer surfaces never enter this layout.
 */
export default function DreamLayout({
  children,
}: {
  children: React.ReactNode;
}): React.ReactElement {
  return (
    <div className={`dream min-h-screen ${dreamFontClass}`}>{children}</div>
  );
}
