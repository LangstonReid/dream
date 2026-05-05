import Link from "next/link";

import { RegisterForm } from "@/components/organisms/register-form/register-form";

export default function RegisterPage(): React.ReactElement {
  return (
    <div className="flex flex-col w-full">
      {/* Header */}
      <div className="mb-9">
        <h1 className="text-[36px] font-bold tracking-[-0.04em] leading-[1.1] mb-2 bg-gradient-to-r from-primary via-[#fb923c] to-foreground bg-clip-text text-transparent">
          Create your Organizer Account
        </h1>
        <p className="text-[15px] text-muted-foreground tracking-tight">
          Sign up to start managing your events.
        </p>
      </div>

      <RegisterForm />

      {/* Footer */}
      <div className="mt-7 pt-5 border-t border-border text-center">
        <p className="text-sm text-muted-foreground">
          Already have an account?{" "}
          <Link
            href="/login"
            className="text-primary font-medium no-underline hover:opacity-80 hover:underline transition-opacity duration-200"
          >
            Sign In
          </Link>
        </p>
      </div>
    </div>
  );
}
