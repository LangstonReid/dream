'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import * as z from 'zod';

import { Button } from '@/components/atoms/button/button';
import { FormField } from '@/components/molecules/form-field/form-field';
import { signInWithPassword } from '@/lib/supabase/actions';

const loginSchema = z.object({
  email: z.string().min(1, { message: 'Required.' }).email({ message: 'Please enter a valid email address.' }),
  password: z.string().min(1, { message: 'Required.' }).min(6, { message: 'Password must be at least 6 characters long' }),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export function PasswordLoginForm(): React.ReactElement {
  const [serverError, setServerError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const router = useRouter();

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = async (data: LoginFormValues) => {
    setServerError(null);
    setSuccessMsg(null);
    const result = await signInWithPassword(data.email, data.password);
    
    if (result?.error) {
      setServerError(result.error);
    } else if (result?.successUrl) {
      setSuccessMsg('Login successful. Welcome back!');
      setTimeout(() => {
        router.push(result.successUrl!);
      }, 1000);
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col w-full">
      <FormField
        label="Email Address"
        type="email"
        placeholder="you@example.com"
        id="login-email"
        autoComplete="email"
        spellCheck={false}
        error={errors.email?.message}
        {...register('email')}
      />

      <div className="relative w-full">
        <FormField
          label="Password"
          type={showPassword ? 'text' : 'password'}
          placeholder="••••••••"
          id="login-password"
          autoComplete="current-password"
          error={errors.password?.message}
          {...register('password')}
        />
        <button
          type="button"
          onClick={() => setShowPassword(!showPassword)}
          className="absolute right-3 top-[34px] text-muted-foreground hover:text-foreground transition-colors"
          tabIndex={-1}
          aria-label={showPassword ? "Hide password" : "Show password"}
        >
          {showPassword ? (
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24M1 1l22 22"/></svg>
          ) : (
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M2 12s3-8 10-8 10 8 10 8-3 8-10 8-10-8-10-8z"/><circle cx="12" cy="12" r="3"/></svg>
          )}
        </button>
      </div>

      <div className="flex justify-end -mt-3 mb-4">
        <Link
          href="/forgot-password"
          className="text-sm text-foreground no-underline transition-colors duration-200 hover:text-primary font-medium"
        >
          Forgot password?
        </Link>
      </div>

      {serverError && (
        <p className="text-sm border border-destructive/50 bg-destructive/10 text-destructive px-3 py-2 rounded-md mb-4 animate-[fadeIn_0.2s_ease]">
          {serverError}
        </p>
      )}

      {successMsg && (
        <p className="text-sm border border-green-500/50 bg-green-500/10 text-green-500 px-3 py-2 rounded-md mb-4 animate-[fadeIn_0.2s_ease]">
          {successMsg}
        </p>
      )}

      <Button type="submit" variant="primary" size="lg" disabled={isSubmitting || !!successMsg} className="w-full">
        {isSubmitting || successMsg ? 'Signing In...' : 'Sign In'}
      </Button>
    </form>
  );
}
