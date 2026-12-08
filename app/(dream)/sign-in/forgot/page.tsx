import { Suspense } from "react";
import {
  AccountSplit,
  ledeClass,
  titleClass,
} from "@/components/dream/account-shell";
import { EmailLinkForm } from "@/components/dream/email-link-form";
import { account } from "@/lib/copy/account";

export default function ForgotPasswordPage(): React.ReactElement {
  return (
    <AccountSplit>
      <div className="flex flex-col gap-6">
        <div>
          <h1 className={titleClass}>{account.forgot.title}</h1>
          <p className={`mt-4 ${ledeClass}`}>{account.forgot.lede}</p>
        </div>
        <Suspense>
          <EmailLinkForm purpose="reset" cta={account.forgot.cta} />
        </Suspense>
      </div>
    </AccountSplit>
  );
}
