'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import * as z from 'zod';

import { Button } from '@/components/atoms/button/button';
import { FormField } from '@/components/molecules/form-field/form-field';

import styles from './magic-link-form.module.css';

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
    // Simulate UI submission for Magic Link
    await new Promise((resolve) => setTimeout(resolve, 1000));
    setIsSubmitted(true);
  };

  const handleTryAnother = () => {
    setIsSubmitted(false);
  };

  if (isSubmitted) {
    return (
      <div className={styles.successContainer}>
        <h3 className={styles.successTitle}>Check your email</h3>
        <p className={styles.successMessage}>
          We sent a magic link to your email address. Click the link to log in.
        </p>
        <Button variant="outline" onClick={handleTryAnother}>
          Try another email
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className={styles.form}>

      <FormField
        label="Email address"
        type="email"
        placeholder="you@example.com"
        id="email"
        error={errors.email?.message}
        {...register('email')}
      />

      <Button
        type="submit"
        variant="primary"
        size="lg"
        disabled={isSubmitting}
        className={styles.fullWidthButton}
      >
        {isSubmitting ? 'Sending...' : 'Send Magic Link'}
      </Button>
    </form>
  );
}
