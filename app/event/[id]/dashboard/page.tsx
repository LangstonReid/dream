import { redirect } from 'next/navigation';
import { Sparkles, Heart } from 'lucide-react';

import { createAdminClient } from '@/lib/supabase/admin';
import { Avatar } from '@/components/atoms/avatar';
import { Badge } from '@/components/atoms/badge';
import type { DbAttendee, DbAttendeeProfile, DbDream, DbGive } from '@/types/database';

interface PageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ token?: string }>;
}

export default async function AttendeeDashboardPage({
  params,
  searchParams,
}: PageProps): Promise<React.ReactElement> {
  const { id: eventId } = await params;
  const { token } = await searchParams;

  if (!token) {
    redirect(`/event/${eventId}`);
  }

  const admin = createAdminClient();

  // Validate token
  const { data: attendee } = await admin
    .from('event_attendees')
    .select('*')
    .eq('event_id', eventId)
    .eq('token', token)
    .single<DbAttendee>();

  if (!attendee || !attendee.onboarding_completed) {
    redirect(`/event/${eventId}?token=${token}`);
  }

  // Fetch profile, dreams, gives in parallel
  const [profileRes, eventRes, dreamsRes, givesRes] = await Promise.all([
    admin
      .from('attendee_profiles')
      .select('*')
      .eq('attendee_id', attendee.id)
      .single<DbAttendeeProfile>(),
    admin
      .from('events')
      .select('name')
      .eq('id', eventId)
      .single<{ name: string }>(),
    admin
      .from('dreams')
      .select('*')
      .eq('attendee_id', attendee.id)
      .order('created_at', { ascending: true })
      .returns<DbDream[]>(),
    admin
      .from('gives')
      .select('*')
      .eq('attendee_id', attendee.id)
      .order('created_at', { ascending: true })
      .returns<DbGive[]>(),
  ]);

  const profile = profileRes.data;
  const eventName = eventRes.data?.name ?? 'this event';
  const dreams = dreamsRes.data ?? [];
  const gives = givesRes.data ?? [];

  return (
    <div className="min-h-screen bg-[#0b0b0b] p-6">
      <div className="max-w-2xl mx-auto">

        {/* Header */}
        <div className="bg-[#141414] border border-border rounded-2xl p-6 mb-6 flex items-center gap-4">
          {profile?.photo_url ? (
            <img
              src={profile.photo_url}
              alt={profile.full_name}
              className="w-16 h-16 rounded-xl object-cover border border-border shrink-0"
            />
          ) : (
            <Avatar email={attendee.email} size="lg" />
          )}
          <div>
            <h1 className="text-xl font-bold text-foreground">
              {profile?.full_name ?? attendee.name}
            </h1>
            {profile?.occupation && (
              <p className="text-sm text-muted-foreground capitalize">{profile.occupation.replace('_', ' ')}</p>
            )}
            {profile?.personal_link && (
              <a
                href={profile.personal_link}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs text-primary hover:underline mt-0.5 block"
              >
                {profile.personal_link}
              </a>
            )}
            <p className="text-xs text-muted-foreground mt-1">{eventName}</p>
          </div>
        </div>

        {/* Dreams */}
        <section className="mb-6">
          <div className="flex items-center gap-1.5 mb-3">
            <Sparkles size={15} className="text-primary" />
            <h2 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
              My Dreams
            </h2>
          </div>
          <div className="space-y-3">
            {dreams.map((d) => (
              <div key={d.id} className="bg-[#141414] border border-border rounded-xl px-4 py-3">
                <p className="text-sm text-foreground leading-snug mb-2">{d.description}</p>
                <div className="flex flex-wrap gap-1.5">
                  {d.category && <Badge variant="primary" className="text-[10px]">{d.category}</Badge>}
                  {(d.tags ?? []).map((t) => (
                    <span key={t} className="text-[10px] text-muted-foreground bg-white/5 px-1.5 py-0.5 rounded">
                      {t}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Gives */}
        <section className="mb-8">
          <div className="flex items-center gap-1.5 mb-3">
            <Heart size={15} className="text-primary" />
            <h2 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
              My Gives
            </h2>
          </div>
          <div className="space-y-3">
            {gives.map((g) => (
              <div key={g.id} className="bg-[#141414] border border-border rounded-xl px-4 py-3">
                <p className="text-sm text-foreground leading-snug mb-2">{g.description}</p>
                <div className="flex flex-wrap gap-1.5">
                  {g.category && <Badge variant="success" className="text-[10px]">{g.category}</Badge>}
                  {(g.tags ?? []).map((t) => (
                    <span key={t} className="text-[10px] text-muted-foreground bg-white/5 px-1.5 py-0.5 rounded">
                      {t}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Awaiting matches banner */}
        <div className="bg-primary/5 border border-primary/20 rounded-xl px-5 py-4 text-center">
          <p className="text-sm text-foreground font-medium mb-1">You're all set! ✦</p>
          <p className="text-xs text-muted-foreground">
            Your matches will be revealed after the organizer reviews and confirms them.
          </p>
        </div>

      </div>
    </div>
  );
}
