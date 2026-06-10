import { format } from "date-fns";
import { Calendar, MapPin, Sparkles, Users } from "lucide-react";
import { redirect } from "next/navigation";
import { AttendeePresenceRow } from "@/components/atoms/attendee-presence-row/attendee-presence-row";
import { Badge } from "@/components/atoms/badge";
import { WhitelabelHeader } from "@/components/atoms/whitelabel-header/whitelabel-header";
import { WhitelabelScope } from "@/components/atoms/whitelabel-scope/whitelabel-scope";
import {
  AttendeeMatchesList,
  type AttendeeMatchView,
} from "@/components/organisms/attendee-matches-list/attendee-matches-list";
import { AttendeeProfileCard } from "@/components/organisms/attendee-profile-card/attendee-profile-card";
import { MyDreamsAndGives } from "@/components/organisms/my-dreams-gives/my-dreams-gives";
import { PeopleWorthMeeting } from "@/components/organisms/people-worth-meeting/people-worth-meeting";
import { createAdminClient } from "@/lib/supabase/admin";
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
  logo_url: string | null;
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
  const [profileRes, eventRes, dreamsRes, givesRes, matchesRes, peerAttendeesRes, peerCountRes] =
    await Promise.all([
      admin
        .from("attendee_profiles")
        .select("*")
        .eq("attendee_id", attendee.id)
        .single<DbAttendeeProfile>(),
      admin
        .from("events")
        .select(
          "name, description, category, cover_image_url, logo_url, event_date, location, host_name, accent_color, attendee_cap",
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
      // Peer attendees for presence row (up to 50 for display)
      admin
        .from("event_attendees")
        .select("id, name")
        .eq("event_id", eventId)
        .eq("onboarding_completed", true)
        .neq("id", attendee.id)
        .order("onboarding_completed_at", { ascending: true })
        .limit(50),
      // Exact peer count (zero data transfer)
      admin
        .from("event_attendees")
        .select("id", { count: "exact", head: true })
        .eq("event_id", eventId)
        .eq("onboarding_completed", true)
        .neq("id", attendee.id),
    ]);

  const profile = profileRes.data;
  const event = eventRes.data;
  const dreams = (dreamsRes.data ?? []) as DbDream[];
  const gives = (givesRes.data ?? []) as DbGive[];
  const matches = (matchesRes.data ?? []) as DbMatch[];

  const displayName = profile?.full_name ?? attendee.name;

  // Build presence row data
  const peerAttendees = (peerAttendeesRes.data ?? []) as { id: string; name: string }[];
  const totalPeerCount = peerCountRes.count ?? 0;
  const peerIds = peerAttendees.map((a) => a.id);
  const { data: peerProfilesRaw } =
    peerIds.length > 0
      ? await admin
          .from("attendee_profiles")
          .select("attendee_id, full_name, photo_url")
          .in("attendee_id", peerIds)
      : { data: [] as { attendee_id: string; full_name: string | null; photo_url: string | null }[] };
  const peerProfileMap = new Map(
    (peerProfilesRaw ?? []).map((p: { attendee_id: string; full_name: string | null; photo_url: string | null }) => [p.attendee_id, p]),
  );
  const presenceList = peerAttendees.map((a) => {
    const prof = peerProfileMap.get(a.id);
    return {
      name: prof?.full_name ?? a.name,
      photoUrl: prof?.photo_url ?? null,
    };
  });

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
                .select("full_name, photo_url, occupation, phone")
                .eq("attendee_id", otherId)
                .maybeSingle<
                  Pick<
                    DbAttendeeProfile,
                    "full_name" | "photo_url" | "occupation" | "phone"
                  >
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

  const accentColor = event?.accent_color ?? "#FF6B35";

  // Flatten matches + their joined info into the shape the matches list expects.
  const matchViews: AttendeeMatchView[] = matches.map((m, i) => {
    const isGiver =
      (m.attendee_a_id === attendee.id && m.direction === "a_gives_b") ||
      (m.attendee_b_id === attendee.id && m.direction === "b_gives_a");
    const prof = matchedProfiles[i];
    return {
      id: m.id,
      role: isGiver ? "giver" : "receiver",
      status: m.status,
      createdAt: m.created_at,
      otherName:
        prof.otherProfile?.full_name ?? prof.otherAttendee?.name ?? "Unknown",
      otherEmail: prof.otherAttendee?.email ?? "",
      otherPhone: prof.otherProfile?.phone ?? null,
      otherPhotoUrl: prof.otherProfile?.photo_url ?? null,
      otherOccupation: prof.otherProfile?.occupation ?? null,
      giveText: prof.giveText,
      dreamText: prof.dreamText,
    };
  });

  return (
    <WhitelabelScope
      accentColor={event?.accent_color}
      className="min-h-screen bg-[#f7f7f8]"
    >
      <WhitelabelHeader
        logoUrl={event?.logo_url}
        eventName={event?.name}
        className="bg-white border-b border-border/60"
      />
      {/* ── Event Hero ──────────────────────────────────────────── */}
      <div className="relative">
        {event?.cover_image_url ? (
          <div className="relative h-52 sm:h-72 overflow-hidden">
            <img
              src={event.cover_image_url}
              alt={event.name}
              className="w-full h-full object-cover"
            />
            {/* Gradient overlay */}
            <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/30 to-transparent" />
            {/* Event info overlay */}
            <div className="absolute bottom-0 left-0 right-0 px-5 pb-6 pt-4">
              <div className="max-w-3xl mx-auto">
                {event.category && (
                  <span className="inline-block text-[10px] font-bold uppercase tracking-widest text-white/80 bg-white/20 border border-white/20 px-2.5 py-1 rounded-full mb-2 backdrop-blur-sm">
                    {event.category}
                  </span>
                )}
                <h1 className="text-2xl sm:text-3xl font-bold text-white leading-tight mb-2">
                  {event.name}
                </h1>
                <div className="flex flex-wrap items-center gap-3 text-white/80 text-xs">
                  {event.event_date && (
                    <span className="flex items-center gap-1.5">
                      <Calendar size={12} className="shrink-0" />
                      {format(new Date(event.event_date), "PPP")}
                    </span>
                  )}
                  {event.location && (
                    <span className="flex items-center gap-1.5">
                      <MapPin size={12} className="shrink-0" />
                      {event.location}
                    </span>
                  )}
                  {event.attendee_cap && (
                    <span className="flex items-center gap-1.5">
                      <Users size={12} className="shrink-0" />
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
            className="relative h-36 sm:h-48 flex items-end"
            style={{
              background: `linear-gradient(135deg, ${accentColor}22 0%, ${accentColor}44 100%)`,
            }}
          >
            <div
              className="absolute inset-0"
              style={{ backgroundColor: `${accentColor}18` }}
            />
            <div className="relative max-w-3xl mx-auto px-5 pb-6 w-full">
              {event?.category && (
                <Badge variant="primary" className="text-[10px] mb-2">
                  {event.category}
                </Badge>
              )}
              <h1 className="text-2xl sm:text-3xl font-bold text-foreground leading-tight mb-2">
                {event?.name ?? "Your Event"}
              </h1>
              <div className="flex flex-wrap items-center gap-3 text-muted-foreground text-xs">
                {event?.event_date && (
                  <span className="flex items-center gap-1.5">
                    <Calendar size={12} className="shrink-0" />
                    {format(new Date(event.event_date), "PPP")}
                  </span>
                )}
                {event?.location && (
                  <span className="flex items-center gap-1.5">
                    <MapPin size={12} className="shrink-0" />
                    {event.location}
                  </span>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ── Main content ────────────────────────────────────────── */}
      <div className="max-w-3xl mx-auto px-5 py-6 space-y-5">
        {/* ── Attendee presence row ───────────────────────────── */}
        <AttendeePresenceRow
          attendees={presenceList}
          totalCount={totalPeerCount}
        />

        {/* Event description (if any) */}
        {event?.description && (
          <div className="bg-white border border-border/60 rounded-2xl px-5 py-4">
            <p className="text-sm text-muted-foreground leading-relaxed">
              {event.description}
            </p>
            {event.host_name && (
              <p className="text-xs text-muted-foreground/60 mt-2">
                Hosted by{" "}
                <span className="font-medium text-foreground">
                  {event.host_name}
                </span>
              </p>
            )}
          </div>
        )}

        {/* ── People Worth Meeting ─────────────────────────────── */}
        <PeopleWorthMeeting eventId={eventId} token={token} />

        {/* ── Match teaser ──────────────────────────────────────── */}
        <div
          className="rounded-2xl border px-4 py-4 flex items-start gap-3"
          style={{
            borderColor: `${accentColor}33`,
            background: `linear-gradient(135deg, ${accentColor}10 0%, ${accentColor}22 100%)`,
          }}
        >
          <div
            className="shrink-0 w-9 h-9 rounded-xl flex items-center justify-center"
            style={{ backgroundColor: `${accentColor}22` }}
          >
            <Sparkles size={16} style={{ color: accentColor }} />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-foreground leading-snug">
              We&apos;re already searching for your matches.
            </p>
            <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
              Our matcher is scanning everyone&apos;s Dreams and Gives in this
              community right now. You&apos;ll hear from us the moment the
              organizer approves your first introduction.
            </p>
          </div>
        </div>

        {/* ── Attendee profile card ─────────────────────────────── */}
        <AttendeeProfileCard
          eventId={eventId}
          token={token}
          fullName={displayName}
          email={attendee.email}
          occupation={profile?.occupation ?? null}
          personalLink={profile?.personal_link ?? null}
          photoUrl={profile?.photo_url ?? null}
          oneLiner={profile?.one_liner ?? null}
          phone={profile?.phone ?? null}
          accentColor={accentColor}
        />

        {/* ── My Dreams & Gives (collapsible) ─────────────────────── */}
        <MyDreamsAndGives
          dreams={dreams}
          gives={gives}
          eventId={eventId}
          token={token}
        />

        {/* ── Matches ────────────────────────────────────────────── */}
        <AttendeeMatchesList
          matches={matchViews}
          eventId={eventId}
          eventName={event?.name ?? null}
          token={token}
        />

        {/* Footer spacer */}
        <div className="h-6" />
      </div>
    </WhitelabelScope>
  );
}
