import { Suspense } from "react";

import { DreamHarp } from "@/components/dream/dream-harp";
import { EmailLinkForm } from "@/components/dream/email-link-form";
import { AccountSplit } from "@/components/dream/primitives";
import { account } from "@/lib/copy/account";

export default function ForgotPasswordPage(): React.ReactElement {
  return (
    <AccountSplit aside={<DreamHarp className="mx-auto max-w-[720px]" />}>
      <div className="flex flex-col gap-6">
        <div>
          <h1 className="font-display text-[40px] leading-[1.05] tracking-[-0.01em] text-foreground">
            {account.forgot.title}
          </h1>
          <p className="mt-4 text-[16px] leading-[1.6] text-text-dim">
            {account.forgot.lede}
          </p>
        </div>
        <Suspense>
          <EmailLinkForm purpose="reset" cta={account.forgot.cta} />
        </Suspense>
      </div>
    </AccountSplit>
  );
}
