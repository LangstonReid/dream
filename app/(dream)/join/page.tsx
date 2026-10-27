import { Suspense } from "react";
import { AccountSplit } from "@/components/dream/account-shell";
import { JoinForm } from "@/components/dream/join-form";

export default function JoinPage(): React.ReactElement {
  return (
    <AccountSplit>
      <Suspense>
        <JoinForm />
      </Suspense>
    </AccountSplit>
  );
}
