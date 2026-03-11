'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import * as z from 'zod';

import { Button } from '@/components/atoms/button/button';
import { FormField } from '@/components/molecules/form-field/form-field';

const magicLinkSchema = z.object({
  email: z.string().email({ message: 'Please enter a valid email address' }),
});

type MagicLinkFormValues = z.infer<typeof magicLinkSchema>;

export function MagicLinkForm(): React.ReactElement {
  const [isSubmitted, setIsSubmitted] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<MagicLinkFormValues>({
    resolver: zodResolver(magicLinkSchema),
    defaultValues: { email: '' },
  });

  const onSubmit = async (_data: MagicLinkFormValues) => {
    await new Promise((resolve) => setTimeout(resolve, 1000));
    setIsSubmitted(true);
  };

  const handleTryAnother = () => {
    setIsSubmitted(false);
  };

  if (isSubmitted) {
    return (
      <div className="flex flex-col items-center text-center py-8 animate-[fadeIn_0.4s_ease-out]">
        <h3 className="text-[28px] font-semibold text-foreground mb-3 tracking-tight">
          Check your email
        </h3>
        <p className="text-base text-muted-foreground mb-8 leading-relaxed">
          We sent a magic link to your email address. Click the link to log in.
        </p>
        <Button variant="outline" onClick={handleTryAnother}>
          Try another email
        </Button>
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

      <Button type="submit" variant="primary" size="lg" disabled={isSubmitting} className="w-full mt-2">
        {isSubmitting ? 'Sending…' : 'Send Magic Link'}
      </Button>
    </form>
  );
}
