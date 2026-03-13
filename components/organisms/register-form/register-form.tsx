'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import * as z from 'zod';

import { Button } from '@/components/atoms/button/button';
import { FormField } from '@/components/molecules/form-field/form-field';
import { registerWithPassword } from '@/lib/supabase/actions';

const registerSchema = z.object({
  email: z.string().email({ message: 'Please enter a valid email address' }),
  password: z.string().min(8, { message: 'Password must be at least 8 characters' }),
});

type RegisterFormValues = z.infer<typeof registerSchema>;

export function RegisterForm(): React.ReactElement {
  const [serverError, setServerError] = useState<string | null>(null);
  const router = useRouter();

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = async (data: RegisterFormValues) => {
    setServerError(null);
    const result = await registerWithPassword(data.email, data.password);
    if (result?.error) {
      setServerError(result.error);
      return;
    }
    if (result?.successUrl) {
      router.push(result.successUrl);
    }
  };


  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col w-full animate-[slideUp_0.6s_cubic-bezier(0.16,1,0.3,1)]">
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
        autoComplete="new-password"
        error={errors.password?.message}
        {...register('password')}
      />

      {serverError && (
        <p className="text-sm text-destructive mb-4 -mt-2 animate-[fadeIn_0.2s_ease]">
          {serverError}
        </p>
      )}

      <Button
        type="submit"
        variant="primary"
        size="lg"
        disabled={isSubmitting}
        className="w-full mt-2"
      >
        {isSubmitting ? 'Creating account…' : 'Sign Up'}
      </Button>
    </form>
  );
}
