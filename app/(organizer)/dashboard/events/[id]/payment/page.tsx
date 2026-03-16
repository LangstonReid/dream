'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';

import { EventPaymentScreen } from '@/components/organisms/event-payment-screen/event-payment-screen';
import type { Event } from '@/types/entities';

export default function EventPaymentPage(): React.ReactElement {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [event, setEvent] = useState<Event | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    fetch(`/api/events/${id}`)
      .then((r) => r.json())
      .then((res) => {
        if (res.success) {
          setEvent(res.data);
        } else {
          setError('Event not found.');
        }
      })
      .catch(() => setError('Failed to load event.'))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <span className="text-muted-foreground text-sm animate-pulse">Loading…</span>
      </div>
    );
  }

  if (error || !event) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-4">
        <p className="text-destructive text-sm">{error ?? 'Event not found.'}</p>
        <button
          onClick={() => router.push('/dashboard')}
          className="text-sm text-primary hover:underline"
        >
          Back to Dashboard
        </button>
      </div>
    );
  }

  return (
    <div className="py-4">
      <EventPaymentScreen event={event} />
    </div>
  );
}
