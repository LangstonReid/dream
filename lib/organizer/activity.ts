/**
 * Turning log rows into readable sentences.
 *
 * The log stores an action (`ACTIVITY_ACTIONS` in `types/entities.ts`) and some
 * metadata. Everything an organizer reads is built here so the Overview and
 * any full-page log cannot describe the same event two different ways.
 */

import { ACTIVITY_ACTIONS } from "@/types/entities";

export type ActivityCategory =
  | "invites"
  | "onboarding"
  | "matches"
  | "messages"
  | "sessions";

export const ACTIVITY_CATEGORIES: Array<{
  id: ActivityCategory | "all";
  label: string;
}> = [
  { id: "all", label: "All" },
  { id: "invites", label: "Invites" },
  { id: "onboarding", label: "Onboarding" },
  { id: "matches", label: "Matches" },
  { id: "messages", label: "Messages" },
  { id: "sessions", label: "Sessions" },
];

const A = ACTIVITY_ACTIONS;

/** Verb phrase completing "<actor> ...", per action. No em dashes. */
const ACTIONS: Record<string, { category: ActivityCategory; phrase: string }> =
  {
    [A.ATTENDEE_INVITED]: { category: "invites", phrase: "was invited" },
    [A.ATTENDEES_BULK_INVITED]: {
      category: "invites",
      phrase: "sent a batch of invites",
    },
    [A.ATTENDEE_INVITE_RESENT]: {
      category: "invites",
      phrase: "sent another invite",
    },
    [A.ATTENDEE_INVITE_CLICKED]: {
      category: "invites",
      phrase: "opened their invite link",
    },
    [A.ATTENDEE_MAGIC_LINK_REQUESTED]: {
      category: "invites",
      phrase: "asked for a sign-in link",
    },
    [A.ATTENDEE_DELETED]: { category: "invites", phrase: "was removed" },

    [A.ATTENDEE_ONBOARDING_COMPLETED]: {
      category: "onboarding",
      phrase: "finished onboarding",
    },
    [A.ATTENDEE_PROFILE_UPDATED]: {
      category: "onboarding",
      phrase: "updated their profile",
    },
    [A.ATTENDEE_DREAM_DELETED]: {
      category: "onboarding",
      phrase: "removed a dream",
    },
    [A.ATTENDEE_GIVE_DELETED]: {
      category: "onboarding",
      phrase: "removed a give",
    },

    [A.MATCH_CREATED]: { category: "matches", phrase: "created a match" },
    [A.MATCH_AI_ACCEPTED]: {
      category: "matches",
      phrase: "accepted a suggestion",
    },
    [A.MATCH_NOTIFIED]: {
      category: "matches",
      phrase: "was told about a match",
    },
    [A.MATCH_DELETED]: { category: "matches", phrase: "removed a match" },
    [A.SUGGESTION_REJECTED]: {
      category: "matches",
      phrase: "skipped a suggestion",
    },
    [A.ATTENDEE_MATCH_OPENED]: {
      category: "matches",
      phrase: "opened a match",
    },
    [A.MATCH_ACCEPTED]: { category: "matches", phrase: "accepted a match" },
    [A.MATCH_DECLINED]: { category: "matches", phrase: "declined a match" },
    [A.MATCH_DECLINED_BY_LINK]: {
      category: "matches",
      phrase: "declined a match from the email",
    },
    [A.ATTENDEE_CONNECTED]: {
      category: "matches",
      phrase: "connected with their match",
    },
    [A.CONTACT_REVEALED]: {
      category: "matches",
      phrase: "exchanged contact details",
    },
    [A.ATTENDEE_CONTACT_COPIED]: {
      category: "matches",
      phrase: "copied a match's contact email",
    },
    [A.ATTENDEE_REACH_OUT_CLICKED]: {
      category: "matches",
      phrase: "started to reach out",
    },
    [A.MATCH_OUTCOME_RECORDED]: {
      category: "matches",
      phrase: "recorded a match outcome",
    },

    [A.EVENT_CREATED]: { category: "sessions", phrase: "created the event" },
    [A.EVENT_UPDATED]: { category: "sessions", phrase: "updated the event" },
    [A.EVENT_ACTIVATED]: {
      category: "sessions",
      phrase: "activated the event",
    },
    [A.EVENT_ARCHIVED]: { category: "sessions", phrase: "closed the event" },
    [A.EVENT_CLOSED]: { category: "sessions", phrase: "closed the event" },
    [A.EVENT_DELETED]: { category: "sessions", phrase: "deleted the event" },
  };

export interface ActivityRow {
  id: string;
  action: string;
  createdAt: string;
  actorName: string | null;
  /** Lets a row be tied to one attendee when two share a name. */
  actorEmail?: string | null;
  actorKind: "organizer" | "attendee" | "system";
  metadata: Record<string, unknown> | null;
}

export interface RenderedActivity {
  id: string;
  category: ActivityCategory;
  actor: string;
  phrase: string;
  createdAt: string;
  /** The match this row points at, when there is one to open. */
  matchId: string | null;
  attendeeId: string | null;
}

function renderOne(row: ActivityRow): RenderedActivity {
  const meta = row.metadata ?? {};
  const def = ACTIONS[row.action];
  return {
    id: row.id,
    category: def?.category ?? "sessions",
    actor: row.actorName ?? (row.actorKind === "organizer" ? "You" : "Someone"),
    phrase: def?.phrase ?? row.action.replace(/[._]/g, " "),
    createdAt: row.createdAt,
    matchId: typeof meta.matchId === "string" ? meta.matchId : null,
    attendeeId: typeof meta.attendeeId === "string" ? meta.attendeeId : null,
  };
}

/** Newest first. */
export function renderActivity(rows: ActivityRow[]): RenderedActivity[] {
  return [...rows]
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
    .map(renderOne);
}

/** "2 min ago", switching to an absolute date once a week has passed. */
export function relativeTime(iso: string, now: Date = new Date()): string {
  const then = Date.parse(iso);
  if (Number.isNaN(then)) return "";
  const mins = Math.floor((now.getTime() - then) / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} hr ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return "yesterday";
  if (days < 7) return `${days} days ago`;
  return new Date(then).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}
