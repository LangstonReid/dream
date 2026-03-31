import { redirect } from 'next/navigation';
import { Sparkles, Heart, ExternalLink, Mail, Briefcase } from 'lucide-react';

import { createAdminClient } from '@/lib/supabase/admin';
import { Avatar } from '@/components/atoms/avatar';
import { Badge } from '@/components/atoms/badge';
import { AttendeeMatchCard } from '@/components/organisms/attendee-match-card/attendee-match-card';
import type { DbAttendee, DbAttendeeProfile, DbDream, DbGive, DbMatch } from '@/types/database';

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

  // Fetch all data in parallel
  const [profileRes, eventRes, dreamsRes, givesRes, matchesRes] = await Promise.all([
    admin
      .from('attendee_profiles')
      .select('*')
      .eq('attendee_id', attendee.id)
      .single<DbAttendeeProfile>(),
    admin
      .from('events')
      .select('name, description, category')
      .eq('id', eventId)
      .single<{ name: string; description: string | null; category: string | null }>(),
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
    admin
      .from('matches')
      .select('*')
      .eq('event_id', eventId)
      .or(`attendee_a_id.eq.${attendee.id},attendee_b_id.eq.${attendee.id}`)
      .neq('status', 'deleted')
      .order('created_at', { ascending: false })
      .returns<DbMatch[]>(),
  ]);

  const profile = profileRes.data;
  const event = eventRes.data;
  const dreams = dreamsRes.data ?? [];
  const gives = givesRes.data ?? [];
  const matches = matchesRes.data ?? [];

  const displayName = profile?.full_name ?? attendee.name;
  const occupation = profile?.occupation
    ? profile.occupation.replace(/_/g, ' ')
    : null;

  // Fetch the matched attendee's info for each match
  const matchedProfiles = await Promise.all(
    matches.map(async (m) => {
      const otherId =
        m.attendee_a_id === attendee.id ? m.attendee_b_id : m.attendee_a_id;
      if (!otherId) return { matchId: m.id, otherAttendee: null, otherProfile: null };

      const [otherAttendeeRes, otherProfileRes] = await Promise.all([
        admin
          .from('event_attendees')
          .select('name, email')
          .eq('id', otherId)
          .single<Pick<DbAttendee, 'name' | 'email'>>(),
        admin
          .from('attendee_profiles')
          .select('full_name, photo_url, occupation')
          .eq('attendee_id', otherId)
          .maybeSingle<Pick<DbAttendeeProfile, 'full_name' | 'photo_url' | 'occupation'>>(),
      ]);

      return {
        matchId: m.id,
        otherAttendee: otherAttendeeRes.data,
        otherProfile: otherProfileRes.data,
      };
    })
  );

  return (
    <div className="min-h-screen bg-background">

      {/* ── Top nav ───────────────────────────────────────────────── */}
      <div className="border-b border-border/50 bg-background">
        <div className="max-w-5xl mx-auto px-6 py-3.5 flex items-center justify-between">
          <span className="text-sm font-bold text-foreground tracking-tight">Dream</span>
          <div className="flex items-center gap-2.5">
            {profile?.photo_url ? (
              <img
                src={profile.photo_url}
                alt={displayName}
                className="w-7 h-7 rounded-full object-cover border border-border/50"
              />
            ) : (
              <div className="w-7 h-7 rounded-full overflow-hidden shrink-0">
                <Avatar email={attendee.email} size="sm" className="w-full h-full" />
              </div>
            )}
            <span className="text-sm font-medium text-foreground">{displayName}</span>
          </div>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-6 py-8 space-y-4">

        {/* ── Event card ────────────────────────────────────────────── */}
        <div className="bg-white border border-border rounded-2xl px-6 py-5 flex items-start justify-between gap-4">
          <div className="flex-1 min-w-0">
            <p className="text-[10px] font-semibold text-muted-foreground/60 uppercase tracking-widest mb-1">
              Event
            </p>
            <h2 className="text-lg font-bold text-foreground leading-tight">
              {event?.name ?? 'Your Event'}
            </h2>
            {event?.description && (
              <p className="text-sm text-muted-foreground mt-1.5 leading-relaxed line-clamp-2">
                {event.description}
              </p>
            )}
          </div>
          <div className="shrink-0 flex flex-col items-end gap-2">
            {event?.category && (
              <Badge variant="primary" className="text-[10px]">{event.category}</Badge>
            )}
            <div className="flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-green-500 shrink-0" />
              <span className="text-[11px] text-muted-foreground">Onboarding complete</span>
            </div>
          </div>
        </div>

        {/* ── Attendee profile card ─────────────────────────────────── */}
        <div className="bg-white border border-border rounded-2xl p-6">
          <p className="text-[10px] font-semibold text-muted-foreground/60 uppercase tracking-widest mb-4">
            Your Profile
          </p>
          <div className="flex items-start gap-5">
            {/* Photo */}
            <div className="shrink-0">
              {profile?.photo_url ? (
                <img
                  src={profile.photo_url}
                  alt={displayName}
                  className="w-20 h-20 rounded-2xl object-cover border border-border"
                />
              ) : (
                <div className="w-20 h-20 rounded-2xl overflow-hidden">
                  <Avatar email={attendee.email} size="lg" className="w-full h-full" />
                </div>
              )}
            </div>

            {/* Details */}
            <div className="flex-1 min-w-0 space-y-2.5">
              <div>
                <h1 className="text-xl font-bold text-foreground leading-tight">{displayName}</h1>
                {occupation && (
                  <p className="text-sm text-muted-foreground capitalize mt-0.5">{occupation}</p>
                )}
              </div>

              <div className="flex flex-wrap gap-x-5 gap-y-1.5">
                <div className="flex items-center gap-1.5">
                  <Mail size={12} className="text-muted-foreground/50 shrink-0" />
                  <span className="text-xs text-muted-foreground">{attendee.email}</span>
                </div>
                {profile?.personal_link && (
                  <a
                    href={profile.personal_link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1.5 text-xs text-primary hover:underline"
                  >
                    <ExternalLink size={11} className="shrink-0" />
                    {profile.personal_link.replace(/^https?:\/\//, '')}
                  </a>
                )}
                {occupation && (
                  <div className="flex items-center gap-1.5">
                    <Briefcase size={12} className="text-muted-foreground/50 shrink-0" />
                    <span className="text-xs text-muted-foreground capitalize">{occupation}</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* ── Dreams + Gives ────────────────────────────────────────── */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

          {/* Dreams */}
          <div className="bg-white border border-border rounded-2xl overflow-hidden flex flex-col">
            <div className="px-5 py-4 border-b border-border/60 flex items-center gap-2 shrink-0">
              <Sparkles size={14} className="text-primary" />
              <h2 className="text-sm font-semibold text-foreground">Dreams</h2>
              <span className="ml-auto text-xs text-muted-foreground bg-black/5 px-2 py-0.5 rounded-full">
                {dreams.length}
              </span>
            </div>
            <div className="overflow-y-auto max-h-72 p-4 space-y-3">
              {dreams.length === 0 ? (
                <p className="text-xs text-muted-foreground/50 italic text-center py-6">No dreams added.</p>
              ) : (
                dreams.map((d) => (
                  <div
                    key={d.id}
                    className="bg-black/[0.03] border border-border/50 rounded-xl px-4 py-3"
                  >
                    <p className="text-sm text-foreground leading-snug mb-2">{d.description}</p>
                    <div className="flex flex-wrap gap-1.5">
                      {d.category && (
                        <Badge variant="primary" className="text-[10px]">{d.category}</Badge>
                      )}
                      {(d.tags ?? []).map((t) => (
                        <span
                          key={t}
                          className="text-[10px] text-muted-foreground bg-black/5 px-1.5 py-0.5 rounded"
                        >
                          {t}
                        </span>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Gives */}
          <div className="bg-white border border-border rounded-2xl overflow-hidden flex flex-col">
            <div className="px-5 py-4 border-b border-border/60 flex items-center gap-2 shrink-0">
              <Heart size={14} className="text-primary" />
              <h2 className="text-sm font-semibold text-foreground">Gives</h2>
              <span className="ml-auto text-xs text-muted-foreground bg-black/5 px-2 py-0.5 rounded-full">
                {gives.length}
              </span>
            </div>
            <div className="overflow-y-auto max-h-72 p-4 space-y-3">
              {gives.length === 0 ? (
                <p className="text-xs text-muted-foreground/50 italic text-center py-6">No gives added.</p>
              ) : (
                gives.map((g) => (
                  <div
                    key={g.id}
                    className="bg-black/[0.03] border border-border/50 rounded-xl px-4 py-3"
                  >
                    <p className="text-sm text-foreground leading-snug mb-2">{g.description}</p>
                    <div className="flex flex-wrap gap-1.5">
                      {g.category && (
                        <Badge variant="primary" className="text-[10px]">{g.category}</Badge>
                      )}
                      {(g.tags ?? []).map((t) => (
                        <span
                          key={t}
                          className="text-[10px] text-muted-foreground bg-black/5 px-1.5 py-0.5 rounded"
                        >
                          {t}
                        </span>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* ── Matches ───────────────────────────────────────────────── */}
        <div className="bg-white border border-border rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-border/60 flex items-center gap-2">
            <span className="text-primary text-sm leading-none">✦</span>
            <h2 className="text-sm font-semibold text-foreground">Matches</h2>
            {matches.length > 0 && (
              <span className="ml-auto text-xs text-muted-foreground bg-black/5 px-2 py-0.5 rounded-full">
                {matches.length}
              </span>
            )}
          </div>

          <div className="p-5">
            {/* Event group heading */}
            {event?.name && (
              <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground/60 mb-4">
                {event.name}
              </p>
            )}

            {matches.length === 0 ? (
              <div className="py-10 text-center">
                <p className="text-sm text-muted-foreground">
                  No matches yet. Check back soon — your organizer is working on it.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {matches.map((m, i) => {
                  const isGiver =
                    (m.attendee_a_id === attendee.id && m.direction === 'a_gives_b') ||
                    (m.attendee_b_id === attendee.id && m.direction === 'b_gives_a');
                  const prof = matchedProfiles[i];
                  return (
                    <AttendeeMatchCard
                      key={m.id}
                      matchId={m.id}
                      eventId={eventId}
                      token={token}
                      role={isGiver ? 'giver' : 'receiver'}
                      status={m.status}
                      otherName={
                        prof.otherProfile?.full_name ?? prof.otherAttendee?.name ?? 'Unknown'
                      }
                      otherEmail={prof.otherAttendee?.email ?? ''}
                      otherPhotoUrl={prof.otherProfile?.photo_url ?? null}
                      otherOccupation={prof.otherProfile?.occupation ?? null}
                    />
                  );
                })}
              </div>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}
