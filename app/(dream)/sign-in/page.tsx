import { redirect } from "next/navigation";
import { Suspense } from "react";

import { AccountSplit } from "@/components/dream/account-shell";
import { SignInForm } from "@/components/dream/sign-in-form";
import { signedInDestination } from "@/lib/auth/person";

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ as?: string; next?: string }>;
}): Promise<React.ReactElement> {
  const { as, next } = await searchParams;
  // Already signed in: there is nothing to sign in to.
  const destination = await signedInDestination(next);
  if (destination) redirect(destination);
  const door = as === "organizer" || as === "attendee" ? as : null;
  return (
    <AccountSplit>
      <Suspense>
        <SignInForm as={door} />
      </Suspense>
    </AccountSplit>
  );
}
