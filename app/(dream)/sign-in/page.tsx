import { Suspense } from "react";

import { AccountSplit } from "@/components/dream/account-shell";
import { SignInForm } from "@/components/dream/sign-in-form";

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ as?: string }>;
}): Promise<React.ReactElement> {
  const { as } = await searchParams;
  const door = as === "organizer" || as === "attendee" ? as : null;
  return (
    <AccountSplit>
      <Suspense>
        <SignInForm as={door} />
      </Suspense>
    </AccountSplit>
  );
}
