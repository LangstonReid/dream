import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AccountSplit } from "@/components/dream/account-shell";
import { JoinForm } from "@/components/dream/join-form";
import { signedInDestination } from "@/lib/auth/person";

export default async function JoinPage(): Promise<React.ReactElement> {
  // Already signed in: there is no account to create.
  const destination = await signedInDestination();
  if (destination) redirect(destination);
  return (
    <AccountSplit>
      <Suspense>
        <JoinForm />
      </Suspense>
    </AccountSplit>
  );
}
