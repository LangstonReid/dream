import { Suspense } from "react";

import { DreamHarp } from "@/components/dream/dream-harp";
import { AccountSplit } from "@/components/dream/primitives";
import { SignInForm } from "@/components/dream/sign-in-form";

export default function SignInPage(): React.ReactElement {
  return (
    <AccountSplit aside={<DreamHarp className="mx-auto max-w-[720px]" />}>
      <Suspense>
        <SignInForm />
      </Suspense>
    </AccountSplit>
  );
}
