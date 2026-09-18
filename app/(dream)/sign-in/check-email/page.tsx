import { Suspense } from "react";

import { CheckEmail } from "@/components/dream/check-email";
import { DreamHarp } from "@/components/dream/dream-harp";
import { AccountSplit } from "@/components/dream/primitives";

export default function CheckEmailPage(): React.ReactElement {
  return (
    <AccountSplit
      aside={<DreamHarp className="mx-auto max-w-[720px]" ambient />}
    >
      <Suspense>
        <CheckEmail />
      </Suspense>
    </AccountSplit>
  );
}
