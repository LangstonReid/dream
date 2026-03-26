'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';

import { Modal } from '@/components/atoms/modal';
import { Button } from '@/components/atoms/button/button';
import { FormField } from '@/components/molecules/form-field/form-field';
import { useAddAttendee } from '@/lib/hooks/use-attendees';
import type { Event } from '@/types/entities';

// ─── Schema ───────────────────────────────────────────────────────────────────

const schema = z.object({
  name: z
    .string()
    .min(1, { message: 'Required.' })
    .refine((v) => v.trim().length > 0, {
      message: 'Spaces are not accepted as an attendee name.',
    })
    .min(2, { message: 'Full name must be at least 2 characters.' }),
  email: z
    .string()
    .min(1, { message: 'Required.' })
    .email({ message: 'Please enter a valid email address.' }),
});

type FormData = z.infer<typeof schema>;

// ─── Props ────────────────────────────────────────────────────────────────────

interface AddAttendeeModalProps {
  event: Event;
  isOpen: boolean;
  onClose: () => void;
}

// ─── Component ────────────────────────────────────────────────────────────────

export function AddAttendeeModal({
  event,
  isOpen,
  onClose,
}: AddAttendeeModalProps): React.ReactElement {
  const addAttendee = useAddAttendee(event.id);
  const [banner, setBanner] = useState<{ type: 'success' | 'warning'; message: string } | null>(null);

  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { name: '', email: '' },
    mode: 'onSubmit',
    reValidateMode: 'onSubmit',
  });

  const onSubmit = async (data: FormData) => {
    setBanner(null);
    try {
      const result = await addAttendee.mutateAsync(data);
      if (result.message?.includes('could not be sent')) {
        // 207 — attendee added but email failed
        setBanner({ type: 'warning', message: result.message });
        reset();
      } else {
        setBanner({
          type: 'success',
          message: 'Attendee added successfully. An invitation email has been sent to their registered email address.',
        });
        reset();
        setTimeout(onClose, 1800);
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Something went wrong.';
      if (message.includes('already been added')) {
        setError('email', { message: 'This attendee has already been added to this event.' });
      } else {
        setBanner({ type: 'warning', message });
      }
    }
  };

  const handleClose = () => {
    reset();
    setBanner(null);
    onClose();
  };

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title='Add Attendee'>
      <form onSubmit={handleSubmit(onSubmit)} className='space-y-4' noValidate>
        {/* Banner */}
        {banner && (
          <div
            className={[
              'px-4 py-3 rounded-lg text-sm',
              banner.type === 'success'
                ? 'bg-green-500/10 border border-green-500/30 text-green-400'
                : 'bg-yellow-500/10 border border-yellow-500/30 text-yellow-400',
            ].join(' ')}
          >
            {banner.message}
          </div>
        )}

        <FormField
          label='Full Name'
          id='attendee-name'
          type='text'
          placeholder='e.g. Jane Smith'
          error={errors.name?.message}
          {...register('name')}
        />

        <FormField
          label='Email Address'
          id='attendee-email'
          type='email'
          placeholder='e.g. jane@example.com'
          error={errors.email?.message}
          {...register('email')}
        />

        <div className='flex gap-3 pt-2'>
          <Button
            type='button'
            variant='outline'
            className='flex-1'
            onClick={handleClose}
            disabled={isSubmitting}
          >
            Cancel
          </Button>
          <Button
            type='submit'
            variant='primary'
            className='flex-1'
            disabled={isSubmitting}
          >
            {isSubmitting ? 'Adding…' : 'Add Attendee'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
