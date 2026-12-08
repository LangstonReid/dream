import { Suspense } from "react";
import { AccountSplit } from "@/components/dream/account-shell";
import { CheckEmail } from "@/components/dream/check-email";

export default function CheckEmailPage(): React.ReactElement {
  return (
    <AccountSplit>
      <Suspense>
        <CheckEmail />
      </Suspense>
    </AccountSplit>
  );
}
