import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { Landing } from "@/components/landing/page/Landing";
import { signedInDestination } from "@/lib/auth/person";
import { SEO } from "@/lib/copy/landing-page";

export const metadata: Metadata = {
  title: SEO.title,
  description: SEO.description,
};

/**
 * The public page. Anyone signed in goes straight to their own place (an
 * organizer's dashboard, an attendee's Home, or the choice between them);
 * everyone else sees the landing page.
 */
export default async function Home(): Promise<React.ReactElement> {
  // Anyone signed in is sent to where they belong; the landing page is for
  // people who are not.
  const destination = await signedInDestination();
  if (destination) redirect(destination);

  return <Landing />;
}
