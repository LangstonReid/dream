import { cookies } from 'next/headers';
import Link from 'next/link';

import { createAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';
import { OnboardingFlow } from '@/components/organisms/onboarding-flow';
import type { DbAttendee, DbDream } from '@/types/database';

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
  const admin = createAdminClient();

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

  // Fetch event name
  const { data: event } = await supabase
    .from('events')
    .select('name')
    .eq('id', eventId)
    .single<{ name: string }>();

  // Fetch up to 5 anonymous dream previews for Step 3 inspiration
  const { data: sampleDreamsRaw } = await admin
    .from('dreams')
    .select('description, category')
    .eq('event_id', eventId)
    .neq('attendee_id', attendee.id)
    .limit(5)
    .returns<Pick<DbDream, 'description' | 'category'>[]>();

  const sampleDreams = (sampleDreamsRaw ?? []).map((d) => ({
    description: d.description,
    category: d.category,
  }));

  return (
    <OnboardingFlow
      attendeeId={attendee.id}
      token={token}
      eventId={eventId}
      attendeeName={attendee.name}
      attendeeEmail={attendee.email}
      eventName={event?.name ?? 'this event'}
      sampleDreams={sampleDreams}
    />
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
