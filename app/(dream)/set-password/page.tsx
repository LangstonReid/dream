import { redirect } from "next/navigation";
import { Suspense } from "react";
import { DreamHarp } from "@/components/dream/dream-harp";
import { AccountSplit } from "@/components/dream/primitives";
import { SetPasswordForm } from "@/components/dream/set-password-form";
import { getSessionUser } from "@/lib/auth/person";

export default async function SetPasswordPage(): Promise<React.ReactElement> {
  const user = await getSessionUser();
  if (!user) redirect("/sign-in?next=/set-password");
  return (
    <AccountSplit aside={<DreamHarp className="mx-auto max-w-[720px]" />}>
      <Suspense>
        <SetPasswordForm email={user.email ?? ""} />
      </Suspense>
    </AccountSplit>
  );
}
