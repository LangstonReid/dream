import { cookies } from 'next/headers';
import Link from 'next/link';

import { createClient } from '@/lib/supabase/server';
import type { DbAttendee } from '@/types/database';

interface PageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ token?: string }>;
}

export default async function EventJoinPage({
  params,
  searchParams,
}: PageProps): Promise<React.ReactElement> {
  const { id: eventId } = await params;
  const { token } = await searchParams;

  if (!token) {
    return <ErrorState message="This invitation link is invalid. Please contact your event organizer." />;
  }

  const supabase = createClient(cookies());

  // Look up attendee by event + token (RLS allows public read with the token)
  const { data: attendee } = await supabase
    .from('event_attendees')
    .select('*')
    .eq('event_id', eventId)
    .eq('token', token)
    .single<DbAttendee>();

  if (!attendee) {
    return <ErrorState message="This invitation link is invalid. Please contact your event organizer." />;
  }

  // Already completed onboarding
  if (attendee.onboarding_completed) {
    return (
      <InfoState
        title="Already Joined"
        message="You have already joined this event. Please check your email for your dashboard link."
      />
    );
  }

  // Token expired
  if (attendee.token_expires_at && new Date(attendee.token_expires_at) < new Date()) {
    return (
      <ErrorState message="This invitation link has expired. Please contact your event organizer to request a new one." />
    );
  }

  // Fetch event name for the welcome screen
  const { data: event } = await supabase
    .from('events')
    .select('name')
    .eq('id', eventId)
    .single<{ name: string }>();

  return (
    <div className="min-h-screen bg-[#0b0b0b] flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-[#141414] border border-border rounded-2xl p-8 text-center">
        <div className="w-12 h-12 rounded-xl bg-primary/20 flex items-center justify-center mx-auto mb-6">
          <span className="text-primary text-xl font-bold">D</span>
        </div>

        <h1 className="text-2xl font-bold text-foreground mb-2">
          Welcome, {attendee.name}!
        </h1>
        <p className="text-muted-foreground mb-6">
          You've been invited to <span className="text-foreground font-medium">{event?.name ?? 'this event'}</span>.
        </p>

        <div className="bg-white/5 rounded-xl p-4 text-left mb-6 space-y-3">
          <p className="text-sm text-muted-foreground">During onboarding you will:</p>
          <div className="flex items-start gap-2 text-sm text-foreground">
            <span className="text-primary mt-0.5">✦</span>
            <span>Share up to 3 <strong>Dreams</strong> — things you are looking for or hoping to receive</span>
          </div>
          <div className="flex items-start gap-2 text-sm text-foreground">
            <span className="text-primary mt-0.5">✦</span>
            <span>Share up to 3 <strong>Gives</strong> — things you can offer to others</span>
          </div>
        </div>

        <p className="text-xs text-muted-foreground mb-6">
          Your matches will be revealed after the event organizer reviews and confirms them.
        </p>

        {/* Onboarding flow placeholder — will be built in the next ticket */}
        <div className="bg-primary/10 border border-primary/20 rounded-lg px-4 py-3 text-sm text-primary">
          Onboarding coming soon. Your invitation has been verified successfully.
        </div>
      </div>
    </div>
  );
}

function ErrorState({ message }: { message: string }): React.ReactElement {
  return (
    <div className="min-h-screen bg-[#0b0b0b] flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-[#141414] border border-border rounded-2xl p-8 text-center">
        <div className="w-12 h-12 rounded-xl bg-red-500/20 flex items-center justify-center mx-auto mb-6">
          <span className="text-red-400 text-xl">✕</span>
        </div>
        <h1 className="text-xl font-bold text-foreground mb-3">Link Unavailable</h1>
        <p className="text-muted-foreground text-sm leading-relaxed">{message}</p>
        <Link
          href="/"
          className="inline-block mt-6 text-sm text-primary hover:underline"
        >
          Return to home
        </Link>
      </div>
    </div>
  );
}

function InfoState({ title, message }: { title: string; message: string }): React.ReactElement {
  return (
    <div className="min-h-screen bg-[#0b0b0b] flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-[#141414] border border-border rounded-2xl p-8 text-center">
        <div className="w-12 h-12 rounded-xl bg-green-500/20 flex items-center justify-center mx-auto mb-6">
          <span className="text-green-400 text-xl">✓</span>
        </div>
        <h1 className="text-xl font-bold text-foreground mb-3">{title}</h1>
        <p className="text-muted-foreground text-sm leading-relaxed">{message}</p>
      </div>
    </div>
  );
}
