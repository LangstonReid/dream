import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AccountSplit } from "@/components/dream/account-shell";
import { SetPasswordForm } from "@/components/dream/set-password-form";
import { getSessionUser } from "@/lib/auth/person";

export default async function SetPasswordPage(): Promise<React.ReactElement> {
  const user = await getSessionUser();
  if (!user) redirect("/sign-in?next=/set-password");
  return (
    <AccountSplit>
      <Suspense>
        <SetPasswordForm email={user.email ?? ""} />
      </Suspense>
    </AccountSplit>
  );
}
