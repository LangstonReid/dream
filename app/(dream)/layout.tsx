import type { Metadata } from "next";
import { dreamFontClass } from "@/components/dream/dream-fonts";
import { DreamScope } from "@/components/dream/dream-scope";

export const metadata: Metadata = {
  title: "Dream",
  description: "Your dreams, your gives, and the people who can help.",
};

/**
 * Everything an attendee sees after onboarding, and the one sign-in for
 * everyone, renders inside the Dream brand scope. See `.dream` in
 * app/globals.css. Organizer surfaces never enter this layout.
 *
 * `DreamScope` sits inside it so every page here, not only the ones that use
 * the account shell, takes the person's light or dark theme. Without it a
 * page like /choose kept the page-wide dark text on the light paper ground.
 */
export default function DreamLayout({
  children,
}: {
  children: React.ReactNode;
}): React.ReactElement {
  return (
    <div className={`dream min-h-screen ${dreamFontClass}`}>
      <DreamScope className="min-h-screen">{children}</DreamScope>
    </div>
  );
}
