import Link from 'next/link';

import { ForgotPasswordForm } from '@/components/organisms/forgot-password-form/forgot-password-form';

export default function ForgotPasswordPage(): React.ReactElement {
  return (
    <div className="flex flex-col w-full">
      <div className="mb-9">
        <h1 className="text-[36px] font-bold tracking-[-0.04em] leading-[1.1] mb-2 bg-gradient-to-r from-primary via-[#fb923c] to-foreground bg-clip-text text-transparent">
          Reset Password
        </h1>
        <p className="text-[15px] text-muted-foreground tracking-tight">
          Enter your email and we&apos;ll send you a reset link.
        </p>
      </div>

      <ForgotPasswordForm />

      <div className="mt-7 pt-5 border-t border-border text-center">
        <p className="text-sm text-muted-foreground">
          Remembered it?{' '}
          <Link
            href="/login"
            className="text-primary font-medium no-underline hover:opacity-80 hover:underline transition-opacity duration-200"
          >
            Back to Login
          </Link>
        </p>
      </div>
    </div>
  );
}
