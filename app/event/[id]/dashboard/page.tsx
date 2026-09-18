import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { WhitelabelHeader } from "@/components/atoms/whitelabel-header/whitelabel-header";
import { WhitelabelScope } from "@/components/atoms/whitelabel-scope/whitelabel-scope";
import { AttendeeDashboardTabs } from "@/components/organisms/attendee-dashboard-tabs/attendee-dashboard-tabs";
import type { AttendeeMatchView } from "@/components/organisms/attendee-matches-list/attendee-matches-list";
import {
  attendeeCookieName,
  findAttendeeRow,
  resolvePageToken,
} from "@/lib/auth/attendee";
import { createAdminClient } from "@/lib/supabase/admin";
import type {
  DbAttendee,
  DbAttendeeProfile,
  DbDream,
  DbGive,
  DbMatch,
  DbMatchConversation,
  DbMatchMessage,
  DbMatchMessageRead,
} from "@/types/database";

interface PageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ token?: string; tab?: string; match?: string }>;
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
  const query = await searchParams;
  const cookieStore = await cookies();
  const resolved = resolvePageToken(
    eventId,
    query.token,
    cookieStore.get(attendeeCookieName(eventId))?.value,
    `/event/${eventId}/dashboard${query.tab ? `?tab=${query.tab}` : ""}`,
  );
  if (resolved.redirectTo) redirect(resolved.redirectTo);
  const token = resolved.token;
  if (!token) redirect(`/event/${eventId}`);

  const admin = createAdminClient();

  // Validate token (expiry enforced)
  const { data: attendee } = await findAttendeeRow(eventId, token);

  if (!attendee || !attendee.onboarding_completed) {
    redirect(`/event/${eventId}`);
  }

  // Fetch all data in parallel
  const [
    profileRes,
    eventRes,
    dreamsRes,
    givesRes,
    matchesRes,
    peerAttendeesRes,
    peerCountRes,
  ] = await Promise.all([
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
    // Show all active matches, pending, accepted, notified (not declined/deleted)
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
  const peerAttendees = (peerAttendeesRes.data ?? []) as {
    id: string;
    name: string;
  }[];
  const totalPeerCount = peerCountRes.count ?? 0;
  const peerIds = peerAttendees.map((a) => a.id);
  const { data: peerProfilesRaw } =
    peerIds.length > 0
      ? await admin
          .from("attendee_profiles")
          .select("attendee_id, full_name, photo_url")
          .in("attendee_id", peerIds)
      : {
          data: [] as {
            attendee_id: string;
            full_name: string | null;
            photo_url: string | null;
          }[],
        };
  const peerProfileMap = new Map(
    (peerProfilesRaw ?? []).map(
      (p: {
        attendee_id: string;
        full_name: string | null;
        photo_url: string | null;
      }) => [p.attendee_id, p],
    ),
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

  const unlockedMatchIds = matches
    .filter((match) => match.status === "unlocked")
    .map((match) => match.id);

  const conversationRows =
    unlockedMatchIds.length > 0
      ? ((
          await admin
            .from("match_conversations")
            .select("*")
            .in("match_id", unlockedMatchIds)
            .returns<DbMatchConversation[]>()
        ).data ?? [])
      : [];

  const conversationMap = new Map(
    conversationRows.map((conversation) => [
      conversation.match_id,
      conversation,
    ]),
  );
  const conversationIds = conversationRows.map(
    (conversation) => conversation.id,
  );

  const [messageRowsRes, readRowsRes] =
    conversationIds.length > 0
      ? await Promise.all([
          admin
            .from("match_messages")
            .select("*")
            .in("conversation_id", conversationIds)
            .is("deleted_at", null)
            .order("created_at", { ascending: false })
            .returns<DbMatchMessage[]>(),
          admin
            .from("match_message_reads")
            .select("*")
            .in("conversation_id", conversationIds)
            .eq("attendee_id", attendee.id)
            .returns<DbMatchMessageRead[]>(),
        ])
      : [
          { data: [] as DbMatchMessage[] },
          { data: [] as DbMatchMessageRead[] },
        ];

  const messageRows = messageRowsRes.data ?? [];
  const readRows = readRowsRes.data ?? [];
  const latestMessageMap = new Map<string, DbMatchMessage>();
  const readMap = new Map(
    readRows.map((read) => [read.conversation_id, read.last_read_at]),
  );
  const unreadCountMap = new Map<string, number>();
  const conversationById = new Map(
    conversationRows.map((conversation) => [conversation.id, conversation]),
  );

  for (const message of messageRows) {
    const conversation = conversationById.get(message.conversation_id);
    if (!conversation) continue;

    if (!latestMessageMap.has(conversation.match_id)) {
      latestMessageMap.set(conversation.match_id, message);
    }

    const lastReadAt = readMap.get(message.conversation_id);
    const isUnread =
      message.sender_attendee_id !== attendee.id &&
      (!lastReadAt ||
        new Date(message.created_at).getTime() >
          new Date(lastReadAt).getTime());

    if (isUnread) {
      unreadCountMap.set(
        conversation.match_id,
        (unreadCountMap.get(conversation.match_id) ?? 0) + 1,
      );
    }
  }

  const accentColor = event?.accent_color ?? "#363C83";

  // Flatten matches + their joined info into the shape the matches list expects.
  const matchViews: AttendeeMatchView[] = matches.map((m, i) => {
    const otherAttendeeId =
      m.attendee_a_id === attendee.id ? m.attendee_b_id : m.attendee_a_id;
    const isGiver =
      (m.attendee_a_id === attendee.id && m.direction === "a_gives_b") ||
      (m.attendee_b_id === attendee.id && m.direction === "b_gives_a");
    const prof = matchedProfiles[i];
    const conversation = conversationMap.get(m.id);
    const latestMessage = latestMessageMap.get(m.id);
    const isMe = (id: string | null) => id === attendee.id;
    const acceptedByMe = isMe(m.attendee_a_id)
      ? Boolean(m.accepted_by_a_at)
      : Boolean(m.accepted_by_b_at);
    const acceptedByThem = isMe(m.attendee_a_id)
      ? Boolean(m.accepted_by_b_at)
      : Boolean(m.accepted_by_a_at);
    // Contact details leave the server only once both people have accepted.
    const unlocked = m.status === "unlocked";
    return {
      id: m.id,
      otherAttendeeId: otherAttendeeId ?? m.id,
      role: isGiver ? "giver" : "receiver",
      status: m.status,
      acceptedByMe,
      acceptedByThem,
      createdAt: m.created_at,
      otherName:
        prof.otherProfile?.full_name ?? prof.otherAttendee?.name ?? "Unknown",
      otherEmail: unlocked ? (prof.otherAttendee?.email ?? "") : "",
      otherPhone: unlocked ? (prof.otherProfile?.phone ?? null) : null,
      otherPhotoUrl: prof.otherProfile?.photo_url ?? null,
      otherOccupation: prof.otherProfile?.occupation ?? null,
      giveText: prof.giveText,
      dreamText: prof.dreamText,
      whySentence: m.why_sentence,
      conversationId: conversation?.id ?? null,
      realtimeChannelKey: conversation?.realtime_channel_key ?? null,
      latestMessageBody: latestMessage?.body ?? null,
      latestMessageAt: latestMessage?.created_at ?? null,
      latestMessageSenderId: latestMessage?.sender_attendee_id ?? null,
      unreadCount: unreadCountMap.get(m.id) ?? 0,
    };
  });

  return (
    <WhitelabelScope
      accentColor={event?.accent_color}
      className="flex h-screen flex-col overflow-hidden bg-background"
    >
      <WhitelabelHeader
        logoUrl={event?.logo_url}
        eventName={event?.name}
        className="bg-surface border-b border-border/60"
      />
      <AttendeeDashboardTabs
        eventId={eventId}
        token={token}
        attendeeId={attendee.id}
        eventName={event?.name ?? "Your Event"}
        eventCategory={event?.category ?? null}
        eventDescription={event?.description ?? null}
        eventDate={event?.event_date ?? null}
        eventLocation={event?.location ?? null}
        eventHostName={event?.host_name ?? null}
        eventAttendeeCap={event?.attendee_cap ?? null}
        displayName={displayName}
        attendeeEmail={attendee.email}
        occupation={profile?.occupation ?? null}
        personalLink={profile?.personal_link ?? null}
        photoUrl={profile?.photo_url ?? null}
        oneLiner={profile?.one_liner ?? null}
        phone={profile?.phone ?? null}
        accentColor={accentColor}
        dreams={dreams}
        gives={gives}
        matches={matchViews}
        presenceList={presenceList}
        totalPeerCount={totalPeerCount}
      />
    </WhitelabelScope>
  );
}
