'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import * as z from 'zod';

import { Button } from '@/components/atoms/button/button';
import { FormField } from '@/components/molecules/form-field/form-field';

const loginSchema = z.object({
  email: z.string().email({ message: 'Please enter a valid email address' }),
  password: z.string().min(1, { message: 'Password is required' }),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export function PasswordLoginForm(): React.ReactElement {
  const [isSubmitted, setIsSubmitted] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = async (_data: LoginFormValues) => {
    await new Promise((resolve) => setTimeout(resolve, 1000));
    setIsSubmitted(true);
  };

  if (isSubmitted) {
    return (
      <div className="flex flex-col items-center text-center py-8 animate-[fadeIn_0.4s_ease-out]">
        <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mb-6 text-primary">
          <svg className="w-8 h-8" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M20 6L9 17l-5-5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
        <h3 className="text-[28px] font-semibold text-foreground mb-3 tracking-tight">Welcome Back</h3>
        <p className="text-base text-muted-foreground leading-relaxed">
          You have successfully logged in.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col w-full">
      <FormField
        label="Email address"
        type="email"
        placeholder="you@example.com…"
        id="email"
        autoComplete="email"
        spellCheck={false}
        error={errors.email?.message}
        {...register('email')}
      />

      <FormField
        label="Password"
        type="password"
        placeholder="••••••••"
        id="password"
        autoComplete="current-password"
        error={errors.password?.message}
        {...register('password')}
      />

      <div className="flex justify-end -mt-3 mb-4">
        <Link
          href="/forgot-password"
          className="text-[13px] text-muted-foreground no-underline transition-colors duration-200 hover:text-primary"
        >
          Forgot your password?
        </Link>
      </div>

      <Button type="submit" variant="primary" size="lg" disabled={isSubmitting} className="w-full mt-2">
        {isSubmitting ? 'Logging in…' : 'Log In'}
      </Button>
    </form>
  );
}
