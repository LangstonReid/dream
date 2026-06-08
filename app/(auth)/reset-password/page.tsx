import { Suspense } from "react";

import { ResetPasswordForm } from "@/components/organisms/reset-password-form/reset-password-form";

export default function ResetPasswordPage(): React.ReactElement {
  return (
    <div className="flex flex-col w-full">
      <div className="mb-9">
        <h1 className="text-[36px] font-bold tracking-[-0.04em] leading-[1.1] mb-2 bg-gradient-to-r from-primary via-[#fb923c] to-foreground bg-clip-text text-transparent">
          New Password
        </h1>
        <p className="text-[15px] text-muted-foreground tracking-tight">
          Choose a strong new password for your account.
        </p>
      </div>

      <Suspense>
        <ResetPasswordForm />
      </Suspense>
    </div>
  );
}
