import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { Landing } from "@/components/landing/landing";
import { signedInDestination } from "@/lib/auth/person";

export const metadata: Metadata = {
  title: "Dream",
  description:
    "Dream asks each person in your community what they're after and what they can give, then introduces the two who can help each other.",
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
