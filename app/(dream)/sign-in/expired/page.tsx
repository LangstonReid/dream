import { Suspense } from "react";
import {
  AccountSplit,
  ledeClass,
  titleClass,
} from "@/components/dream/account-shell";
import { EmailLinkForm } from "@/components/dream/email-link-form";
import { Envelope } from "@/components/dream/envelope";
import { account } from "@/lib/copy/account";

export default function ExpiredLinkPage(): React.ReactElement {
  return (
    <AccountSplit>
      <div className="flex flex-col gap-6">
        <Envelope open />
        <div>
          <h1 className={titleClass}>{account.expired.title}</h1>
          <p className={`mt-4 ${ledeClass}`}>{account.expired.body}</p>
        </div>
        <Suspense>
          <EmailLinkForm purpose="signin" cta={account.expired.cta} />
        </Suspense>
      </div>
    </AccountSplit>
  );
}
