import { redirect } from "next/navigation";
import { format } from "date-fns";
import {
  Mail,
  ExternalLink,
  MapPin,
  Calendar,
  Users,
  Sparkles,
  Heart,
} from "lucide-react";

import { createAdminClient } from "@/lib/supabase/admin";
import { Avatar } from "@/components/atoms/avatar";
import { Badge } from "@/components/atoms/badge";
import { AttendeeMatchCard } from "@/components/organisms/attendee-match-card/attendee-match-card";
import type {
  DbAttendee,
  DbAttendeeProfile,
  DbDream,
  DbGive,
  DbMatch,
} from "@/types/database";

interface PageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ token?: string }>;
}

interface DbEventFull {
  name: string;
  description: string | null;
  category: string | null;
  cover_image_url: string | null;
  event_date: string | null;
  location: string | null;
  host_name: string | null;
  accent_color: string | null;
  attendee_cap: number | null;
}

export default async function AttendeeDashboardPage({
  params,
  searchParams,
}: PageProps): Promise<React.ReactElement> {
  const { id: eventId } = await params;
  const { token } = await searchParams;

  if (!token) redirect(`/event/${eventId}`);

  const admin = createAdminClient();

  // Validate token
  const { data: attendee } = await admin
    .from("event_attendees")
    .select("*")
    .eq("event_id", eventId)
    .eq("token", token)
    .single<DbAttendee>();

  if (!attendee || !attendee.onboarding_completed) {
    redirect(`/event/${eventId}?token=${token}`);
  }

  // Fetch all data in parallel
  const [profileRes, eventRes, dreamsRes, givesRes, matchesRes] =
    await Promise.all([
      admin
        .from("attendee_profiles")
        .select("*")
        .eq("attendee_id", attendee.id)
        .single<DbAttendeeProfile>(),
      admin
        .from("events")
        .select(
          "name, description, category, cover_image_url, event_date, location, host_name, accent_color, attendee_cap",
        )
        .eq("id", eventId)
        .single<DbEventFull>(),
      admin
        .from("dreams")
        .select("*")
        .eq("attendee_id", attendee.id)
        .order("created_at", { ascending: true }),
      admin
        .from("gives")
        .select("*")
        .eq("attendee_id", attendee.id)
        .order("created_at", { ascending: true }),
      // Show all active matches — pending, accepted, notified (not declined/deleted)
      admin
        .from("matches")
        .select("*")
        .eq("event_id", eventId)
        .or(`attendee_a_id.eq.${attendee.id},attendee_b_id.eq.${attendee.id}`)
        .not("status", "in", '("declined","deleted")')
        .order("created_at", { ascending: false }),
    ]);

  const profile = profileRes.data;
  const event = eventRes.data;
  const dreams = (dreamsRes.data ?? []) as DbDream[];
  const gives = (givesRes.data ?? []) as DbGive[];
  const matches = (matchesRes.data ?? []) as DbMatch[];

  const displayName = profile?.full_name ?? attendee.name;
  const occupation = profile?.occupation
    ? profile.occupation.replace(/_/g, " ")
    : null;

  // Fetch the matched attendee's info + give/dream text for each match
  const matchedProfiles = await Promise.all(
    matches.map(async (m) => {
      const otherId =
        m.attendee_a_id === attendee.id ? m.attendee_b_id : m.attendee_a_id;

      const [otherAttendeeRes, otherProfileRes, giveRes, dreamRes] =
        await Promise.all([
          otherId
            ? admin
                .from("event_attendees")
                .select("name, email")
                .eq("id", otherId)
                .single<Pick<DbAttendee, "name" | "email">>()
            : Promise.resolve({ data: null }),
          otherId
            ? admin
                .from("attendee_profiles")
                .select("full_name, photo_url, occupation")
                .eq("attendee_id", otherId)
                .maybeSingle<
                  Pick<DbAttendeeProfile, "full_name" | "photo_url" | "occupation">
                >()
            : Promise.resolve({ data: null }),
          m.give_id
            ? admin
                .from("gives")
                .select("description")
                .eq("id", m.give_id)
                .maybeSingle<{ description: string }>()
            : Promise.resolve({ data: null }),
          m.dream_id
            ? admin
                .from("dreams")
                .select("description")
                .eq("id", m.dream_id)
                .maybeSingle<{ description: string }>()
            : Promise.resolve({ data: null }),
        ]);

      return {
        matchId: m.id,
        otherAttendee: otherAttendeeRes.data,
        otherProfile: otherProfileRes.data,
        giveText: giveRes.data?.description ?? null,
        dreamText: dreamRes.data?.description ?? null,
      };
    }),
  );

  const accentColor = event?.accent_color ?? "#ed295d";

  return (
    <div className='min-h-screen bg-[#f7f7f8]'>
      {/* ── Event Hero ──────────────────────────────────────────── */}
      <div className='relative'>
        {event?.cover_image_url ? (
          <div className='relative h-52 sm:h-72 overflow-hidden'>
            <img
              src={event.cover_image_url}
              alt={event.name}
              className='w-full h-full object-cover'
            />
            {/* Gradient overlay */}
            <div className='absolute inset-0 bg-gradient-to-t from-black/70 via-black/30 to-transparent' />
            {/* Event info overlay */}
            <div className='absolute bottom-0 left-0 right-0 px-5 pb-6 pt-4'>
              <div className='max-w-3xl mx-auto'>
                {event.category && (
                  <span className='inline-block text-[10px] font-bold uppercase tracking-widest text-white/80 bg-white/20 border border-white/20 px-2.5 py-1 rounded-full mb-2 backdrop-blur-sm'>
                    {event.category}
                  </span>
                )}
                <h1 className='text-2xl sm:text-3xl font-bold text-white leading-tight mb-2'>
                  {event.name}
                </h1>
                <div className='flex flex-wrap items-center gap-3 text-white/80 text-xs'>
                  {event.event_date && (
                    <span className='flex items-center gap-1.5'>
                      <Calendar size={12} className='shrink-0' />
                      {format(new Date(event.event_date), "PPP")}
                    </span>
                  )}
                  {event.location && (
                    <span className='flex items-center gap-1.5'>
                      <MapPin size={12} className='shrink-0' />
                      {event.location}
                    </span>
                  )}
                  {event.attendee_cap && (
                    <span className='flex items-center gap-1.5'>
                      <Users size={12} className='shrink-0' />
                      {event.attendee_cap.toLocaleString()} attendees
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>
        ) : (
          /* No cover image — styled header band */
          <div
            className='relative h-36 sm:h-48 flex items-end'
            style={{
              background: `linear-gradient(135deg, ${accentColor}22 0%, ${accentColor}44 100%)`,
            }}
          >
            <div
              className='absolute inset-0'
              style={{ backgroundColor: `${accentColor}18` }}
            />
            <div className='relative max-w-3xl mx-auto px-5 pb-6 w-full'>
              {event?.category && (
                <Badge variant='primary' className='text-[10px] mb-2'>
                  {event.category}
                </Badge>
              )}
              <h1 className='text-2xl sm:text-3xl font-bold text-foreground leading-tight mb-2'>
                {event?.name ?? "Your Event"}
              </h1>
              <div className='flex flex-wrap items-center gap-3 text-muted-foreground text-xs'>
                {event?.event_date && (
                  <span className='flex items-center gap-1.5'>
                    <Calendar size={12} className='shrink-0' />
                    {format(new Date(event.event_date), "PPP")}
                  </span>
                )}
                {event?.location && (
                  <span className='flex items-center gap-1.5'>
                    <MapPin size={12} className='shrink-0' />
                    {event.location}
                  </span>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ── Main content ────────────────────────────────────────── */}
      <div className='max-w-3xl mx-auto px-5 py-6 space-y-5'>
        {/* Event description (if any) */}
        {event?.description && (
          <div className='bg-white border border-border/60 rounded-2xl px-5 py-4'>
            <p className='text-sm text-muted-foreground leading-relaxed'>
              {event.description}
            </p>
            {event.host_name && (
              <p className='text-xs text-muted-foreground/60 mt-2'>
                Hosted by{" "}
                <span className='font-medium text-foreground'>
                  {event.host_name}
                </span>
              </p>
            )}
          </div>
        )}

        {/* ── Attendee profile card ─────────────────────────────── */}
        <div className='bg-white border border-border/60 rounded-2xl overflow-hidden'>
          {/* Accent top strip */}
          <div
            className='h-1 w-full'
            style={{ backgroundColor: accentColor }}
          />
          <div className='p-5'>
            <p className='text-[10px] font-bold uppercase tracking-widest text-muted-foreground/60 mb-4'>
              Your Profile
            </p>
            <div className='flex items-start gap-4'>
              <div className='shrink-0'>
                {profile?.photo_url ? (
                  <img
                    src={profile.photo_url}
                    alt={displayName}
                    className='w-16 h-16 rounded-2xl object-cover border border-border'
                  />
                ) : (
                  <div className='w-16 h-16 rounded-2xl overflow-hidden border border-border'>
                    <Avatar
                      email={attendee.email}
                      size='lg'
                      className='w-full h-full'
                    />
                  </div>
                )}
              </div>
              <div className='flex-1 min-w-0 space-y-2'>
                <div>
                  <h2 className='text-lg font-bold text-foreground leading-tight'>
                    {displayName}
                  </h2>
                  {occupation && (
                    <p className='text-sm text-muted-foreground capitalize mt-0.5'>
                      {occupation}
                    </p>
                  )}
                </div>
                <div className='flex flex-wrap gap-x-4 gap-y-1.5'>
                  <div className='flex items-center gap-1.5'>
                    <Mail
                      size={11}
                      className='text-muted-foreground/50 shrink-0'
                    />
                    <span className='text-xs text-muted-foreground'>
                      {attendee.email}
                    </span>
                  </div>
                  {profile?.personal_link && (
                    <a
                      href={profile.personal_link}
                      target='_blank'
                      rel='noopener noreferrer'
                      className='flex items-center gap-1.5 text-xs text-primary hover:underline'
                    >
                      <ExternalLink size={11} className='shrink-0' />
                      {profile.personal_link.replace(/^https?:\/\//, "")}
                    </a>
                  )}
                </div>
                <div className='flex items-center gap-1.5'>
                  <span className='w-1.5 h-1.5 rounded-full bg-green-500 shrink-0' />
                  <span className='text-[11px] text-muted-foreground'>
                    Onboarding complete
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ── Dreams + Gives ─────────────────────────────────────── */}
        <div className='grid grid-cols-1 sm:grid-cols-2 gap-4'>
          {/* Dreams */}
          <div className='bg-white border border-border/60 rounded-2xl overflow-hidden'>
            <div className='px-5 py-3.5 border-b border-border/50 flex items-center gap-2'>
              <Sparkles size={13} className='text-primary' />
              <span className='text-sm font-semibold text-foreground'>
                Dreams
              </span>
              <span className='ml-auto text-xs text-muted-foreground bg-black/5 px-2 py-0.5 rounded-full'>
                {dreams.length}
              </span>
            </div>
            <div className='p-4 space-y-2.5 max-h-56 overflow-y-auto'>
              {dreams.length === 0 ? (
                <p className='text-xs text-muted-foreground/50 italic text-center py-4'>
                  No dreams added.
                </p>
              ) : (
                dreams.map((d) => (
                  <div
                    key={d.id}
                    className='bg-black/[0.03] border border-border/40 rounded-xl px-3.5 py-2.5'
                  >
                    <p className='text-sm text-foreground leading-snug mb-1.5'>
                      {d.description}
                    </p>
                    <div className='flex flex-wrap gap-1.5'>
                      {d.category && (
                        <Badge variant='primary' className='text-[10px]'>
                          {d.category}
                        </Badge>
                      )}
                      {(d.tags ?? []).map((t) => (
                        <span
                          key={t}
                          className='text-[10px] text-muted-foreground bg-black/5 px-1.5 py-0.5 rounded'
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
          <div className='bg-white border border-border/60 rounded-2xl overflow-hidden'>
            <div className='px-5 py-3.5 border-b border-border/50 flex items-center gap-2'>
              <Heart size={13} className='text-primary' />
              <span className='text-sm font-semibold text-foreground'>
                Gives
              </span>
              <span className='ml-auto text-xs text-muted-foreground bg-black/5 px-2 py-0.5 rounded-full'>
                {gives.length}
              </span>
            </div>
            <div className='p-4 space-y-2.5 max-h-56 overflow-y-auto'>
              {gives.length === 0 ? (
                <p className='text-xs text-muted-foreground/50 italic text-center py-4'>
                  No gives added.
                </p>
              ) : (
                gives.map((g) => (
                  <div
                    key={g.id}
                    className='bg-black/[0.03] border border-border/40 rounded-xl px-3.5 py-2.5'
                  >
                    <p className='text-sm text-foreground leading-snug mb-1.5'>
                      {g.description}
                    </p>
                    <div className='flex flex-wrap gap-1.5'>
                      {g.category && (
                        <Badge variant='primary' className='text-[10px]'>
                          {g.category}
                        </Badge>
                      )}
                      {(g.tags ?? []).map((t) => (
                        <span
                          key={t}
                          className='text-[10px] text-muted-foreground bg-black/5 px-1.5 py-0.5 rounded'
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

        {/* ── Matches ────────────────────────────────────────────── */}
        <div>
          {/* Section heading */}
          <div className='flex items-center gap-2 mb-4'>
            <span className='text-sm font-bold text-foreground'>
              Your Matches
            </span>
            {matches.length > 0 && (
              <span className='text-xs text-muted-foreground bg-black/5 px-2 py-0.5 rounded-full'>
                {matches.length}
              </span>
            )}
          </div>

          {/* Event group label */}
          {event?.name && matches.length > 0 && (
            <p className='text-[10px] font-bold uppercase tracking-widest text-muted-foreground/60 mb-3'>
              {event.name}
            </p>
          )}

          {matches.length === 0 ? (
            <div className='bg-white border border-border/60 rounded-2xl py-14 text-center'>
              <p className='text-sm text-muted-foreground'>
                No matches yet. Check back soon — your organizer is working on
                it.
              </p>
            </div>
          ) : (
            <div className='space-y-4'>
              {matches.map((m, i) => {
                const isGiver =
                  (m.attendee_a_id === attendee.id &&
                    m.direction === "a_gives_b") ||
                  (m.attendee_b_id === attendee.id &&
                    m.direction === "b_gives_a");
                const prof = matchedProfiles[i];
                return (
                  <AttendeeMatchCard
                    key={m.id}
                    matchId={m.id}
                    eventId={eventId}
                    token={token}
                    role={isGiver ? "giver" : "receiver"}
                    status={m.status}
                    otherName={
                      prof.otherProfile?.full_name ??
                      prof.otherAttendee?.name ??
                      "Unknown"
                    }
                    otherEmail={prof.otherAttendee?.email ?? ""}
                    otherPhotoUrl={prof.otherProfile?.photo_url ?? null}
                    otherOccupation={prof.otherProfile?.occupation ?? null}
                    giveText={prof.giveText}
                    dreamText={prof.dreamText}
                  />
                );
              })}
            </div>
          )}
        </div>

        {/* Footer spacer */}
        <div className='h-6' />
      </div>
    </div>
  );
}
