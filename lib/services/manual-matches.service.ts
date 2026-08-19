import type { SupabaseClient } from "@supabase/supabase-js";

import {
  sendConsolidatedMatchNotificationPair,
  sendMatchNotificationPair,
} from "@/lib/email/match-notification-orchestrator";
import type { DbDream, DbGive, DbMatch } from "@/types/database";
import {
  ACTIVITY_ACTIONS,
  type Event,
  type Match,
  toMatch,
} from "@/types/entities";

import { activityLogService } from "./activity-log.service";
import { emailLogService } from "./email-log.service";
import {
  type ManualMatchPairInput,
  validateManualMatchPairs,
} from "./manual-match-validation";
import { orchestrateMatchEmail } from "./match-emails.service";
import { MATCH_STATE_MESSAGES } from "./match-state-machine";
import {
  getGiverAttendeeId,
  getReceiverAttendeeId,
  matchesService,
} from "./matches.service";

export interface ManualMatchingItem {
  id: string;
  attendeeId: string;
  attendeeName: string;
  attendeeEmail: string;
  avatarUrl: string | null;
  category: string | null;
  text: string;
}

export interface ManualMatchingData {
  dreams: ManualMatchingItem[];
  gives: ManualMatchingItem[];
  blockedPairs: Array<{
    dreamId: string;
    giveId: string;
    reason: "duplicate";
  }>;
}

export interface ManualMatchBatchResult {
  created: Array<{
    matchId: string;
    dreamId: string;
    giveId: string;
  }>;
  emailFailures: Array<{
    matchId: string;
    dreamId: string;
    giveId: string;
    error: string;
  }>;
}

type ManualMatchBatchServiceResult =
  | { ok: true; data: ManualMatchBatchResult }
  | { ok: false; status: number; message: string };

interface AttendeeRow {
  id: string;
  name: string;
  email: string;
}

interface ProfileRow {
  attendee_id: string;
  full_name: string | null;
  photo_url: string | null;
}

interface CreatedMatchRow {
  match_id?: string;
  dream_id?: string;
  give_id?: string;
  created_match_id?: string;
  created_dream_id?: string;
  created_give_id?: string;
}

interface NormalizedCreatedMatchRow {
  match_id: string;
  dream_id: string;
  give_id: string;
}

function validationMessage(code: string): string {
  switch (code) {
    case "empty":
      return "At least one Dream and Give pair is required.";
    case "missing_dream":
      return "One or more selected Dreams could not be found for this event.";
    case "missing_give":
      return "One or more selected Gives could not be found for this event.";
    case "self_match":
      return "A Dream and Give from the same attendee cannot be matched.";
    case "duplicate_input":
      return "The batch includes the same Dream and Give pair more than once.";
    case "duplicate_existing":
      return "An active match already exists for one or more selected pairs.";
    default:
      return "The selected matches are invalid.";
  }
}

function validationStatus(code: string): number {
  switch (code) {
    case "empty":
    case "duplicate_input":
      return 400;
    case "duplicate_existing":
      return 409;
    default:
      return 422;
  }
}

function rpcStatus(code: string | undefined): number {
  switch (code) {
    case "22023":
      return 400;
    case "23505":
      return 409;
    case "23514":
      return 422;
    case "42501":
      return 403;
    case "P0002":
      return 404;
    default:
      return 500;
  }
}

function buildItem(
  row: DbDream | DbGive,
  attendeeMap: Map<string, AttendeeRow>,
  profileMap: Map<string, ProfileRow>,
): ManualMatchingItem | null {
  if (!row.attendee_id) return null;
  const attendee = attendeeMap.get(row.attendee_id);
  if (!attendee) return null;
  const profile = profileMap.get(row.attendee_id);
  return {
    id: row.id,
    attendeeId: row.attendee_id,
    attendeeName: profile?.full_name ?? attendee.name,
    attendeeEmail: attendee.email,
    avatarUrl: profile?.photo_url ?? null,
    category: row.category,
    text: row.description,
  };
}

function normalizeCreatedMatchRow(
  row: CreatedMatchRow,
): NormalizedCreatedMatchRow | null {
  const matchId = row.match_id ?? row.created_match_id;
  const dreamId = row.dream_id ?? row.created_dream_id;
  const giveId = row.give_id ?? row.created_give_id;
  if (!matchId || !dreamId || !giveId) return null;
  return {
    match_id: matchId,
    dream_id: dreamId,
    give_id: giveId,
  };
}

async function loadActivePairs(
  supabase: SupabaseClient,
  eventId: string,
): Promise<
  | { data: ManualMatchingData["blockedPairs"]; error: null }
  | { data: null; error: string }
> {
  const { data, error } = await supabase
    .from("matches")
    .select("dream_id, give_id")
    .eq("event_id", eventId)
    .neq("status", "deleted")
    .not("dream_id", "is", null)
    .not("give_id", "is", null)
    .returns<Array<{ dream_id: string; give_id: string }>>();

  if (error) return { data: null, error: error.message };
  return {
    data: (data ?? []).map((pair) => ({
      dreamId: pair.dream_id,
      giveId: pair.give_id,
      reason: "duplicate" as const,
    })),
    error: null,
  };
}

export const manualMatchesService = {
  async getManualMatchingData(
    supabase: SupabaseClient,
    eventId: string,
  ): Promise<
    { data: ManualMatchingData; error: null } | { data: null; error: string }
  > {
    const [dreamsRes, givesRes, blockedRes] = await Promise.all([
      supabase
        .from("dreams")
        .select("*")
        .eq("event_id", eventId)
        .not("attendee_id", "is", null)
        .order("created_at", { ascending: false })
        .returns<DbDream[]>(),
      supabase
        .from("gives")
        .select("*")
        .eq("event_id", eventId)
        .not("attendee_id", "is", null)
        .order("created_at", { ascending: false })
        .returns<DbGive[]>(),
      loadActivePairs(supabase, eventId),
    ]);

    if (dreamsRes.error) {
      return { data: null, error: dreamsRes.error.message };
    }
    if (givesRes.error) {
      return { data: null, error: givesRes.error.message };
    }
    if (blockedRes.error) {
      return { data: null, error: blockedRes.error };
    }
    const blockedPairs = blockedRes.data ?? [];

    const attendeeIds = Array.from(
      new Set(
        [...(dreamsRes.data ?? []), ...(givesRes.data ?? [])]
          .map((row) => row.attendee_id)
          .filter((id): id is string => Boolean(id)),
      ),
    );

    const [attendeesRes, profilesRes] =
      attendeeIds.length > 0
        ? await Promise.all([
            supabase
              .from("event_attendees")
              .select("id, name, email")
              .in("id", attendeeIds)
              .returns<AttendeeRow[]>(),
            supabase
              .from("attendee_profiles")
              .select("attendee_id, full_name, photo_url")
              .eq("event_id", eventId)
              .in("attendee_id", attendeeIds)
              .returns<ProfileRow[]>(),
          ])
        : [
            { data: [] as AttendeeRow[], error: null },
            { data: [] as ProfileRow[], error: null },
          ];

    if (attendeesRes.error) {
      return { data: null, error: attendeesRes.error.message };
    }
    if (profilesRes.error) {
      return { data: null, error: profilesRes.error.message };
    }

    const attendeeMap = new Map(
      (attendeesRes.data ?? []).map((attendee) => [attendee.id, attendee]),
    );
    const profileMap = new Map(
      (profilesRes.data ?? []).map((profile) => [profile.attendee_id, profile]),
    );

    const data = {
      dreams: (dreamsRes.data ?? [])
        .map((row) => buildItem(row, attendeeMap, profileMap))
        .filter((item): item is ManualMatchingItem => Boolean(item)),
      gives: (givesRes.data ?? [])
        .map((row) => buildItem(row, attendeeMap, profileMap))
        .filter((item): item is ManualMatchingItem => Boolean(item)),
      blockedPairs,
    };

    return {
      data: {
        dreams: data.dreams,
        gives: data.gives,
        blockedPairs: data.blockedPairs,
      },
      error: null,
    };
  },

  async createBatch(input: {
    userSupabase: SupabaseClient;
    adminSupabase: SupabaseClient;
    event: Event;
    userId: string;
    organizerName: string;
    pairs: ManualMatchPairInput[];
  }): Promise<ManualMatchBatchServiceResult> {
    const manualData = await manualMatchesService.getManualMatchingData(
      input.adminSupabase,
      input.event.id,
    );
    if (manualData.error || !manualData.data) {
      return {
        ok: false,
        status: 500,
        message:
          manualData.error ?? "Manual matching data could not be loaded.",
      };
    }

    const validation = validateManualMatchPairs({
      pairs: input.pairs,
      dreams: manualData.data.dreams.map((dream) => ({
        id: dream.id,
        attendeeId: dream.attendeeId,
      })),
      gives: manualData.data.gives.map((give) => ({
        id: give.id,
        attendeeId: give.attendeeId,
      })),
      existingPairs: manualData.data.blockedPairs,
    });

    if (!validation.ok) {
      return {
        ok: false,
        status: validationStatus(validation.error.code),
        message: validationMessage(validation.error.code),
      };
    }

    const { data: rpcRows, error: rpcError } = await input.userSupabase.rpc(
      "create_manual_matches_with_feedback",
      {
        p_event_id: input.event.id,
        p_pairs: input.pairs,
      },
    );

    if (rpcError || !rpcRows) {
      return {
        ok: false,
        status: rpcStatus(rpcError?.code),
        message: rpcError?.message ?? "Manual matches could not be created.",
      };
    }

    const createdRows = (rpcRows as CreatedMatchRow[])
      .map(normalizeCreatedMatchRow)
      .filter((row): row is NormalizedCreatedMatchRow => Boolean(row));
    if (createdRows.length === 0) {
      return {
        ok: false,
        status: 500,
        message: "Manual matches could not be created.",
      };
    }

    const matchIds = createdRows.map((row) => row.match_id);
    const { data: matchRows, error: matchError } = await input.adminSupabase
      .from("matches")
      .select("*")
      .in("id", matchIds)
      .returns<DbMatch[]>();

    if (matchError || !matchRows) {
      return {
        ok: false,
        status: 500,
        message: matchError?.message ?? "Created matches could not be loaded.",
      };
    }

    const matchMap = new Map(matchRows.map((row) => [row.id, toMatch(row)]));
    const result: ManualMatchBatchResult = {
      created: createdRows.map((row) => ({
        matchId: row.match_id,
        dreamId: row.dream_id,
        giveId: row.give_id,
      })),
      emailFailures: [],
    };

    const notificationGroups = new Map<
      string,
      { rows: NormalizedCreatedMatchRow[]; matches: Match[] }
    >();

    for (const row of createdRows) {
      const match = matchMap.get(row.match_id);
      if (!match) {
        result.emailFailures.push({
          matchId: row.match_id,
          dreamId: row.dream_id,
          giveId: row.give_id,
          error: "Created match could not be loaded for notification.",
        });
        continue;
      }

      await activityLogService.logActivity(input.adminSupabase, {
        eventId: input.event.id,
        userId: input.userId,
        action: ACTIVITY_ACTIONS.MATCH_CREATED,
        metadata: {
          matchId: match.id,
          giveId: row.give_id,
          dreamId: row.dream_id,
          batchCreated: true,
        },
      });

      const giverAttendeeId = getGiverAttendeeId(match);
      const receiverAttendeeId = getReceiverAttendeeId(match);
      if (!giverAttendeeId || !receiverAttendeeId) {
        result.emailFailures.push({
          matchId: match.id,
          dreamId: row.dream_id,
          giveId: row.give_id,
          error: "Match has no receiver attendee.",
        });
        continue;
      }

      const groupKey = `${giverAttendeeId}:${receiverAttendeeId}`;
      const group = notificationGroups.get(groupKey);
      if (group) {
        group.rows.push(row);
        group.matches.push(match);
      } else {
        notificationGroups.set(groupKey, {
          rows: [row],
          matches: [match],
        });
      }
    }

    for (const group of notificationGroups.values()) {
      const notified = await notifyCreatedMatchGroup({
        adminSupabase: input.adminSupabase,
        event: input.event,
        matches: group.matches,
        userId: input.userId,
        organizerName: input.organizerName,
      });

      if (!notified.ok) {
        result.emailFailures.push(
          ...group.rows.map((row) => ({
            matchId: row.match_id,
            dreamId: row.dream_id,
            giveId: row.give_id,
            error: notified.error,
          })),
        );
      }
    }

    return { ok: true, data: result };
  },
};

async function notifyCreatedMatch(input: {
  adminSupabase: SupabaseClient;
  event: Event;
  match: Match;
  userId: string;
  organizerName: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const receiverAttendeeId = getReceiverAttendeeId(input.match);
  if (!receiverAttendeeId) {
    return {
      ok: false,
      error: "Match has no receiver attendee.",
    };
  }

  const orchestrated = await orchestrateMatchEmail(input.adminSupabase, {
    userId: input.userId,
    matchId: input.match.id,
    emailType: "match_notification",
    send: () =>
      sendMatchNotificationPair(
        input.adminSupabase,
        input.match,
        input.event,
        input.organizerName,
      ),
  });

  if (!orchestrated.success) {
    return {
      ok: false,
      error: orchestrated.error ?? "Match notification could not be sent.",
    };
  }

  const { data: notified, error: transitionError } =
    await matchesService.transitionStatus(
      input.adminSupabase,
      input.match.id,
      "notified",
    );

  if (transitionError || !notified) {
    return {
      ok: false,
      error: transitionError ?? MATCH_STATE_MESSAGES.invalidTransition,
    };
  }

  await activityLogService.logActivity(input.adminSupabase, {
    eventId: input.event.id,
    userId: input.userId,
    action: ACTIVITY_ACTIONS.MATCH_NOTIFIED,
    metadata: {
      matchId: input.match.id,
      receiverAttendeeId,
      autoTriggeredByManualBatch: true,
    },
  });

  return { ok: true };
}

async function notifyCreatedMatchGroup(input: {
  adminSupabase: SupabaseClient;
  event: Event;
  matches: Match[];
  userId: string;
  organizerName: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  if (input.matches.length === 0) {
    return { ok: false, error: "No matches to notify." };
  }
  if (input.matches.length === 1) {
    const match = input.matches[0];
    if (!match) return { ok: false, error: "No matches to notify." };
    return notifyCreatedMatch({
      adminSupabase: input.adminSupabase,
      event: input.event,
      match,
      userId: input.userId,
      organizerName: input.organizerName,
    });
  }

  const receiverAttendeeId = getReceiverAttendeeId(input.matches[0]);
  if (!receiverAttendeeId) {
    return {
      ok: false,
      error: "Match has no receiver attendee.",
    };
  }

  const sent = await sendConsolidatedMatchNotificationPair(
    input.adminSupabase,
    input.matches,
    input.event,
    input.organizerName,
  );

  await Promise.all(
    input.matches.map((match) =>
      emailLogService.logEmail(input.adminSupabase, {
        userId: input.userId,
        matchId: match.id,
        emailType: "match_notification",
        status: sent.success ? "sent" : "failed",
      }),
    ),
  );

  if (!sent.success) {
    return {
      ok: false,
      error: sent.error ?? "Match notification could not be sent.",
    };
  }

  for (const match of input.matches) {
    const { data: notified, error: transitionError } =
      await matchesService.transitionStatus(
        input.adminSupabase,
        match.id,
        "notified",
      );

    if (transitionError || !notified) {
      return {
        ok: false,
        error: transitionError ?? MATCH_STATE_MESSAGES.invalidTransition,
      };
    }

    await activityLogService.logActivity(input.adminSupabase, {
      eventId: input.event.id,
      userId: input.userId,
      action: ACTIVITY_ACTIONS.MATCH_NOTIFIED,
      metadata: {
        matchId: match.id,
        receiverAttendeeId,
        autoTriggeredByManualBatch: true,
        consolidatedNotification: true,
      },
    });
  }

  return { ok: true };
}
