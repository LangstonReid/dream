import Link from "next/link";
import { Suspense } from "react";

import { PasswordLoginForm } from "@/components/organisms/password-login-form/password-login-form";

export default function LoginPage(): React.ReactElement {
  return (
    <div className="flex flex-col w-full">
      {/* Header */}
      <div className="mb-9">
        <h1 className="text-[36px] font-bold tracking-[-0.04em] leading-[1.1] mb-2 bg-gradient-to-r from-primary via-[#fb923c] to-foreground bg-clip-text text-transparent">
          Welcome Back
        </h1>
        <p className="text-[15px] text-muted-foreground tracking-tight">
          Sign in to your organizer account
        </p>
      </div>

      <Suspense>
        <PasswordLoginForm />
      </Suspense>

      {/* Footer */}
      <div className="mt-7 pt-5 border-t border-border text-center">
        <p className="text-sm text-muted-foreground">
          Don&apos;t have an account?{" "}
          <Link
            href="/register"
            className="text-primary font-medium no-underline hover:opacity-80 hover:underline transition-opacity duration-200"
          >
            Sign up
          </Link>
        </p>
      </div>
    </div>
  );
}
