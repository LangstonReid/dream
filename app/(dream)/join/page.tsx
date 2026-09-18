import { Suspense } from "react";

import { DreamHarp } from "@/components/dream/dream-harp";
import { JoinForm } from "@/components/dream/join-form";
import { AccountSplit } from "@/components/dream/primitives";

export default function JoinPage(): React.ReactElement {
  return (
    <AccountSplit aside={<DreamHarp className="mx-auto max-w-[720px]" />}>
      <Suspense>
        <JoinForm />
      </Suspense>
    </AccountSplit>
  );
}
