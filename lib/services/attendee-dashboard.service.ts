import type { AttendeeMatchView } from "@/components/organisms/attendee-matches-list/attendee-matches-list";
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

export interface DbEventFull {
  name: string;
  description: string | null;
  category: string | null;
  cover_image_url: string | null;
  logo_url: string | null;
  created_at: string;
  location: string | null;
  host_name: string | null;
  accent_color: string | null;
  attendee_cap: number | null;
}

export interface AttendeeDashboardData {
  event: DbEventFull | null;
  profile: DbAttendeeProfile | null;
  displayName: string;
  dreams: DbDream[];
  gives: DbGive[];
  matchViews: AttendeeMatchView[];
  presenceList: Array<{ name: string; photoUrl: string | null }>;
  totalPeerCount: number;
}

/**
 * Everything the attendee's event room shows: profile, entries, matches with
 * the other side's card data, conversations and unread counts. Shared by the
 * legacy /event/[id]/dashboard page and /home/events/[id]. Contact details
 * leave the server only for `unlocked` matches.
 */
export async function loadAttendeeDashboard(
  eventId: string,
  attendee: DbAttendee,
): Promise<AttendeeDashboardData> {
  const admin = createAdminClient();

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
        "name, description, category, cover_image_url, logo_url, created_at, location, host_name, accent_color, attendee_cap",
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

  // Three independent pieces of work. They all start from what the first
  // stage returned, so they run together instead of one after another, which
  // is what keeps this page from costing five round trips in a row.
  const [peerProfilesRaw, matchedProfiles, conversationState] =
    await Promise.all([
      loadPeerProfiles(admin, peerIds),
      loadMatchedInfo(admin, attendee.id, matches),
      loadConversationState(admin, attendee.id, matches),
    ]);
  const { conversationMap, latestMessageMap, unreadCountMap } =
    conversationState;

  const peerProfileMap = new Map(
    peerProfilesRaw.map((p) => [p.attendee_id, p]),
  );
  const presenceList = peerAttendees.map((a) => {
    const prof = peerProfileMap.get(a.id);
    return {
      name: prof?.full_name ?? a.name,
      photoUrl: prof?.photo_url ?? null,
    };
  });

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
      explanation: m.attendee_explanation,
      talkingPoint: m.attendee_talking_point,
      conversationId: conversation?.id ?? null,
      realtimeChannelKey: conversation?.realtime_channel_key ?? null,
      latestMessageBody: latestMessage?.body ?? null,
      latestMessageAt: latestMessage?.created_at ?? null,
      latestMessageSenderId: latestMessage?.sender_attendee_id ?? null,
      unreadCount: unreadCountMap.get(m.id) ?? 0,
    };
  });

  return {
    event: event ?? null,
    profile: profile ?? null,
    displayName,
    dreams,
    gives,
    matchViews,
    presenceList,
    totalPeerCount,
  };
}

type AdminClient = ReturnType<typeof createAdminClient>;

interface PeerProfileRow {
  attendee_id: string;
  full_name: string | null;
  photo_url: string | null;
}

async function loadPeerProfiles(
  admin: AdminClient,
  peerIds: string[],
): Promise<PeerProfileRow[]> {
  if (peerIds.length === 0) return [];
  const { data } = await admin
    .from("attendee_profiles")
    .select("attendee_id, full_name, photo_url")
    .in("attendee_id", peerIds);
  return (data ?? []) as PeerProfileRow[];
}

interface MatchedInfo {
  matchId: string;
  otherAttendee: Pick<DbAttendee, "name" | "email"> | null;
  otherProfile: Pick<
    DbAttendeeProfile,
    "full_name" | "photo_url" | "occupation" | "phone"
  > | null;
  giveText: string | null;
  dreamText: string | null;
}

/**
 * The other person, their profile and the dream and give text for every match,
 * in four queries in total. It used to be four queries per match.
 */
async function loadMatchedInfo(
  admin: AdminClient,
  attendeeId: string,
  matches: DbMatch[],
): Promise<MatchedInfo[]> {
  const otherIdOf = (m: DbMatch) =>
    m.attendee_a_id === attendeeId ? m.attendee_b_id : m.attendee_a_id;
  const otherIds = [
    ...new Set(matches.map(otherIdOf).filter((id): id is string => !!id)),
  ];
  const giveIds = [
    ...new Set(
      matches.map((m) => m.give_id).filter((id): id is string => !!id),
    ),
  ];
  const dreamIds = [
    ...new Set(
      matches.map((m) => m.dream_id).filter((id): id is string => !!id),
    ),
  ];

  const [attendeesRes, profilesRes, givesRes, dreamsRes] = await Promise.all([
    otherIds.length
      ? admin
          .from("event_attendees")
          .select("id, name, email")
          .in("id", otherIds)
      : Promise.resolve({ data: [] }),
    otherIds.length
      ? admin
          .from("attendee_profiles")
          .select("attendee_id, full_name, photo_url, occupation, phone")
          .in("attendee_id", otherIds)
      : Promise.resolve({ data: [] }),
    giveIds.length
      ? admin.from("gives").select("id, description").in("id", giveIds)
      : Promise.resolve({ data: [] }),
    dreamIds.length
      ? admin.from("dreams").select("id, description").in("id", dreamIds)
      : Promise.resolve({ data: [] }),
  ]);

  const attendeeById = new Map(
    (
      (attendeesRes.data ?? []) as Array<
        Pick<DbAttendee, "name" | "email"> & { id: string }
      >
    ).map((a) => [a.id, a]),
  );
  const profileById = new Map(
    (
      (profilesRes.data ?? []) as Array<
        Pick<
          DbAttendeeProfile,
          "full_name" | "photo_url" | "occupation" | "phone"
        > & { attendee_id: string }
      >
    ).map((p) => [p.attendee_id, p]),
  );
  const giveById = new Map(
    ((givesRes.data ?? []) as Array<{ id: string; description: string }>).map(
      (g) => [g.id, g.description],
    ),
  );
  const dreamById = new Map(
    ((dreamsRes.data ?? []) as Array<{ id: string; description: string }>).map(
      (d) => [d.id, d.description],
    ),
  );

  return matches.map((m) => {
    const otherId = otherIdOf(m);
    return {
      matchId: m.id,
      otherAttendee: otherId ? (attendeeById.get(otherId) ?? null) : null,
      otherProfile: otherId ? (profileById.get(otherId) ?? null) : null,
      giveText: m.give_id ? (giveById.get(m.give_id) ?? null) : null,
      dreamText: m.dream_id ? (dreamById.get(m.dream_id) ?? null) : null,
    };
  });
}

interface ConversationState {
  conversationMap: Map<string, DbMatchConversation>;
  latestMessageMap: Map<string, DbMatchMessage>;
  unreadCountMap: Map<string, number>;
}

/** Conversations for unlocked matches, the latest message and unread counts. */
async function loadConversationState(
  admin: AdminClient,
  attendeeId: string,
  matches: DbMatch[],
): Promise<ConversationState> {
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
            .eq("attendee_id", attendeeId)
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
      message.sender_attendee_id !== attendeeId &&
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

  return { conversationMap, latestMessageMap, unreadCountMap };
}
