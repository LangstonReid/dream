"use client";

import {
  Check,
  Eye,
  Gift,
  Lock,
  Mail,
  MessageSquare,
  MoreHorizontal,
  Phone,
  Star,
  UserCheck,
  Users,
  X as XIcon,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Avatar } from "@/components/atoms/avatar";
import { matchNote } from "@/lib/copy/matches";
import type { ApiResponse } from "@/types";
import {
  ACTIVITY_ACTIONS,
  type Match,
  type MatchStatus,
} from "@/types/entities";

import { GeneratedEmailPanel } from "./generated-email-panel";

function logAttendeeActivity(
  eventId: string,
  token: string,
  action: string,
  matchId?: string,
): void {
  void fetch(`/api/event/${eventId}/attendee-activity`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token, action, matchId }),
  }).catch(() => {
    // Observational, swallow failures silently.
  });
}

/** Renders the one-sentence match reason (spec H2). Stays quiet during the
 *  initial fetch instead of showing placeholder text that would read like
 *  "AI is thinking", the goal is to feel like natural editorial copy. */
function WhySentence({
  sentence,
  loading,
}: {
  sentence: string | null;
  loading: boolean;
}): React.ReactElement | null {
  if (loading) {
    return <div className="h-3 w-3/4 rounded bg-surface-3 animate-pulse" />;
  }
  if (!sentence) return null;
  return <p className="text-sm text-foreground/80 leading-snug">{sentence}</p>;
}

/** The note both people read about a match, and one thing to talk about (FR-MAT-8). */
function MatchNote({
  explanation,
  talkingPoint,
  className = "",
}: {
  explanation?: string | null;
  talkingPoint?: string | null;
  className?: string;
}): React.ReactElement | null {
  if (!explanation) return null;
  return (
    <div className={`space-y-1 ${className}`}>
      <p className="text-sm leading-relaxed text-foreground">{explanation}</p>
      {talkingPoint ? (
        <p className="text-sm leading-relaxed text-foreground/80">
          <span className="font-semibold">{matchNote.talkAbout}:</span>{" "}
          {talkingPoint}
        </p>
      ) : null}
    </div>
  );
}

function MatchReasonBlocks({
  matches,
  revealed,
}: {
  matches: AttendeeMatchCardItem[];
  revealed: boolean;
}): React.ReactElement | null {
  const visibleMatches = matches.filter(
    (match) => match.giveText || match.dreamText,
  );
  if (visibleMatches.length === 0) return null;

  return (
    <div className="bg-surface-2 border border-border rounded-xl p-4 space-y-4">
      {visibleMatches.map((match, index) => {
        const isGiver = match.role === "giver";
        return (
          <div
            key={match.id}
            className={[
              "space-y-3",
              index > 0 ? "border-t border-border pt-4" : "",
            ].join(" ")}
          >
            {visibleMatches.length > 1 && (
              <p className="text-[10px] font-bold uppercase tracking-widest text-primary/70">
                Reason {index + 1}
              </p>
            )}
            {match.giveText && (
              <div>
                <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/70 mb-1">
                  {revealed
                    ? isGiver
                      ? "You're giving"
                      : "They're giving"
                    : "The Give"}
                </p>
                <p className="text-sm text-foreground leading-snug">
                  {match.giveText}
                </p>
              </div>
            )}
            {match.dreamText && (
              <div>
                <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/70 mb-1">
                  {revealed
                    ? isGiver
                      ? "Their dream"
                      : "Your dream"
                    : "The Dream"}
                </p>
                <p className="text-sm text-foreground leading-snug">
                  {match.dreamText}
                </p>
              </div>
            )}
            <MatchNote
              explanation={match.explanation}
              talkingPoint={match.talkingPoint}
            />
          </div>
        );
      })}
    </div>
  );
}

interface AttendeeMatchCardProps {
  eventId: string;
  token: string;
  currentName?: string;
  otherName: string;
  otherEmail: string;
  otherPhone: string | null;
  otherPhotoUrl: string | null;
  otherOccupation: string | null;
  matches: AttendeeMatchCardItem[];
  variant?: "default" | "clientCard";
}

interface AttendeeMatchCardItem {
  id: string;
  role: "giver" | "receiver";
  status: MatchStatus;
  acceptedByMe?: boolean;
  acceptedByThem?: boolean;
  createdAt: string;
  giveText: string | null;
  dreamText: string | null;
  explanation?: string | null;
  talkingPoint?: string | null;
}

async function respondToMatch({
  eventId,
  matchId,
  token,
  action,
}: {
  eventId: string;
  matchId: string;
  token: string;
  action: "accept" | "decline";
}): Promise<{ success: boolean; message: string }> {
  try {
    const res = await fetch(
      `/api/event/${eventId}/matches/${matchId}/respond`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, action }),
      },
    );
    const json = (await res.json()) as ApiResponse<Match>;
    return {
      success: !!json.success,
      message: json.message ?? (json.success ? "Done." : "Action failed."),
    };
  } catch {
    return { success: false, message: "Network error. Please try again." };
  }
}

export function AttendeeMatchCard({
  eventId,
  token,
  currentName,
  otherName,
  otherEmail,
  otherPhone,
  otherPhotoUrl,
  otherOccupation,
  matches,
  variant = "default",
}: AttendeeMatchCardProps): React.ReactElement {
  const router = useRouter();
  const primaryMatch = matches[0];
  const primaryMatchId = primaryMatch?.id ?? "";
  const hasGiving = matches.some((match) => match.role === "giver");
  const hasReceiving = matches.some((match) => match.role === "receiver");
  const isMixedRole = hasGiving && hasReceiving;
  const isGiver = hasGiving && !hasReceiving;
  // Either side can respond until they have. Contact opens when both have.
  const actionableMatches = matches.filter(
    (match) =>
      (match.status === "notified" || match.status === "accepted") &&
      !match.acceptedByMe,
  );
  const waitingOnThem = matches.some(
    (match) =>
      match.status === "accepted" &&
      match.acceptedByMe &&
      !match.acceptedByThem,
  );
  const hasUnlocked = matches.some((match) => match.status === "unlocked");
  const hasNotified = matches.some((match) => match.status === "notified");
  const allPending = matches.every((match) => match.status === "pending");
  const allAccepted = matches.every((match) => match.status === "accepted");
  const shouldShowResponseActions = actionableMatches.length > 0;
  const reasonCount = matches.length;

  const [emailCopied, setEmailCopied] = useState(false);
  const [phoneCopied, setPhoneCopied] = useState(false);
  const [actionMenuOpen, setActionMenuOpen] = useState(false);
  const [responding, setResponding] = useState<"accept" | "decline" | null>(
    null,
  );
  const [responseMessage, setResponseMessage] = useState<{
    text: string;
    tone: "success" | "error";
  } | null>(null);

  // H2: one-sentence match reason. Fetched lazily on mount; the server
  // caches the result on the match row so subsequent views are instant.
  const [whySentence, setWhySentence] = useState<string | null>(null);
  const [whyLoading, setWhyLoading] = useState(true);

  // K1 + Section B: "I connected with them" tap. Ephemeral session confirmation
  //, server dedupes per (attendee, match) so repeat taps across sessions don't
  // double-count, but we don't bother fetching prior state on mount.
  const [connected, setConnected] = useState(false);
  const [connecting, setConnecting] = useState(false);

  // Observational: log that the attendee opened this match. Server-side dedup
  // means this only inserts one row per (attendee, matchId) lifetime.
  useEffect(() => {
    if (!primaryMatchId) return;
    logAttendeeActivity(
      eventId,
      token,
      ACTIVITY_ACTIONS.ATTENDEE_MATCH_OPENED,
      primaryMatchId,
    );
  }, [eventId, token, primaryMatchId]);

  const actionMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!actionMenuOpen) return;

    function handlePointerDown(event: PointerEvent) {
      if (
        event.target instanceof Node &&
        actionMenuRef.current?.contains(event.target)
      ) {
        return;
      }
      setActionMenuOpen(false);
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setActionMenuOpen(false);
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [actionMenuOpen]);

  // Fetch the one-sentence match reason. We kick this off regardless of
  // status so the sentence is ready the moment the card displays it.
  const storedNote = matches.find((match) => Boolean(match.explanation));
  const hasStoredNote = storedNote !== undefined;
  useEffect(() => {
    // A match with its stored note (FR-MAT-8) needs no on-demand sentence.
    if (!primaryMatchId || hasStoredNote) {
      setWhyLoading(false);
      return;
    }
    let cancelled = false;
    setWhyLoading(true);
    fetch(`/api/event/${eventId}/matches/${primaryMatchId}/why`)
      .then((r) => r.json())
      .then((json: { success: boolean; data?: { sentence: string } }) => {
        if (cancelled) return;
        if (json.success && json.data?.sentence) {
          setWhySentence(json.data.sentence);
        }
      })
      .catch(() => {
        // Non-fatal, the sentence is a nice-to-have. The card still works
        // without it.
      })
      .finally(() => {
        if (!cancelled) setWhyLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [eventId, primaryMatchId, hasStoredNote]);

  function copyEmail() {
    navigator.clipboard.writeText(otherEmail).then(() => {
      setEmailCopied(true);
      setTimeout(() => setEmailCopied(false), 2000);
      logAttendeeActivity(
        eventId,
        token,
        ACTIVITY_ACTIONS.ATTENDEE_CONTACT_COPIED,
        primaryMatchId,
      );
    });
  }

  function copyPhone() {
    if (!otherPhone) return;
    navigator.clipboard.writeText(otherPhone).then(() => {
      setPhoneCopied(true);
      setTimeout(() => setPhoneCopied(false), 2000);
      logAttendeeActivity(
        eventId,
        token,
        ACTIVITY_ACTIONS.ATTENDEE_CONTACT_COPIED,
        primaryMatchId,
      );
    });
  }

  async function handleMarkConnected() {
    if (connected || connecting) return;
    setConnecting(true);
    try {
      // The helper is fire-and-forget; we await a microtask so the optimistic
      // state flip happens after the POST is queued.
      logAttendeeActivity(
        eventId,
        token,
        ACTIVITY_ACTIONS.ATTENDEE_CONNECTED,
        primaryMatchId,
      );
      setConnected(true);
    } finally {
      setConnecting(false);
    }
  }

  async function handleRespond(action: "accept" | "decline") {
    if (actionableMatches.length === 0) return;
    setResponding(action);
    setResponseMessage(null);
    const results = await Promise.all(
      actionableMatches.map((match) =>
        respondToMatch({ eventId, matchId: match.id, token, action }),
      ),
    );
    const failed = results.find((result) => !result.success);
    if (!failed) {
      if (variant !== "clientCard") {
        setResponseMessage({
          text:
            actionableMatches.length === 1
              ? (results[0]?.message ?? "Done.")
              : `${action === "accept" ? "Accepted" : "Declined"} ${actionableMatches.length} matches.`,
          tone: "success",
        });
      }
      // Re-fetch the server-rendered page so status flips and identity reveals.
      router.refresh();
    } else {
      setResponseMessage({ text: failed.message, tone: "error" });
      setResponding(null);
    }
  }

  // Visual treatment shared across states
  const cardBorder = "border-primary/20";
  const cardBg = "bg-gradient-to-br from-primary/[0.04] to-primary/[0.08]";
  const roleColor = "text-primary";
  const roleBg = "bg-primary/10 border-primary/20";
  const roleLabel = isMixedRole
    ? "You are matched"
    : isGiver
      ? "You are giving"
      : "You are receiving";
  const roleIcon = isGiver ? (
    <Gift size={11} className="shrink-0" />
  ) : (
    <Star size={11} className="shrink-0" />
  );
  const primaryTopic =
    (isGiver ? primaryMatch?.dreamText : primaryMatch?.giveText) ??
    primaryMatch?.dreamText ??
    primaryMatch?.giveText ??
    "a useful introduction";
  const trimmedTopic = primaryTopic.replace(/\s+/g, " ").trim();
  const shortTopic =
    trimmedTopic.length > 72 ? `${trimmedTopic.slice(0, 72)}...` : trimmedTopic;
  const currentInitial =
    (currentName ?? "You").trim().charAt(0).toUpperCase() || "Y";
  if (variant === "clientCard") {
    const detailHref = `/event/${eventId}/dashboard/matches/${primaryMatchId}`;

    if (allPending) {
      return (
        <article className="rounded-lg border border-border-strong bg-surface p-5 shadow-sm">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary text-primary-foreground">
              <Users size={17} />
            </span>
            <div>
              <p className="font-bold text-foreground font-heading">
                Match being prepared
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                Your organizer is preparing the introduction.
              </p>
            </div>
          </div>
        </article>
      );
    }

    if (allAccepted && waitingOnThem) {
      return (
        <article className="rounded-lg border border-border-strong bg-surface p-5 shadow-sm">
          <p className="text-sm font-semibold text-foreground">
            You accepted. Waiting on {otherName}.
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Contact details are shared once you have both accepted.
          </p>
        </article>
      );
    }

    const revealed = hasUnlocked;

    return (
      <article
        className={[
          "relative rounded-lg border border-border-strong bg-surface p-5 shadow-sm transition-colors hover:border-primary/50",
          actionMenuOpen ? "z-40" : "z-0",
        ].join(" ")}
      >
        <Link
          href={detailHref}
          aria-label={`Open match with ${otherName}`}
          className="absolute inset-0 z-10 rounded-lg"
        />
        <div className="relative z-20 mb-5 flex items-center justify-between gap-4 pointer-events-none [&_button]:pointer-events-auto [&_a]:pointer-events-auto [&_[data-no-card-open]]:pointer-events-auto">
          <p className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
            <Eye size={13} />
            Only visible to both of you · Recently
          </p>
          {revealed ? (
            <div ref={actionMenuRef} className="relative" data-no-card-open>
              <button
                type="button"
                aria-label="More match actions"
                aria-expanded={actionMenuOpen}
                onClick={(event) => {
                  event.stopPropagation();
                  setActionMenuOpen((open) => !open);
                }}
                className="flex h-10 w-10 cursor-pointer list-none items-center justify-center rounded-full bg-surface-2 text-muted-foreground transition-colors hover:bg-hover"
              >
                <MoreHorizontal size={18} />
              </button>
              {actionMenuOpen && (
                <div className="absolute right-0 top-11 z-50 w-56 rounded-lg border border-border-strong bg-surface p-2 shadow-xl">
                  <GeneratedEmailPanel
                    eventId={eventId}
                    matchId={primaryMatchId}
                    token={token}
                    compact
                  />
                </div>
              )}
            </div>
          ) : (
            <button
              type="button"
              disabled
              aria-label="More match actions"
              className="flex h-10 w-10 items-center justify-center rounded-full bg-surface-3 text-muted-foreground"
              data-no-card-open
            >
              <MoreHorizontal size={18} />
            </button>
          )}
        </div>

        {revealed ? (
          <div className="relative mb-4 flex flex-wrap items-center gap-2 text-lg leading-tight">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
              {currentInitial}
            </span>
            <span className="font-bold text-foreground">You</span>
            <span className="text-muted-foreground">matched with</span>
            <Avatar
              photoUrl={otherPhotoUrl}
              name={otherName}
              email={otherEmail}
              size="sm"
            />
            <span className="font-bold text-foreground">{otherName}</span>
          </div>
        ) : (
          <div className="relative mb-4 flex flex-wrap items-center gap-2 text-lg leading-tight">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
              {currentInitial}
            </span>
            <span className="font-bold text-foreground">You</span>
            <span className="text-muted-foreground">matched with</span>
            <Avatar
              photoUrl={otherPhotoUrl}
              name={otherName}
              email={otherEmail}
              size="sm"
            />
          </div>
        )}

        <p className="relative mb-5 text-base leading-relaxed text-muted-foreground">
          You are{" "}
          <span
            className={
              isGiver
                ? "font-semibold text-success-fg"
                : "font-semibold text-info-fg"
            }
          >
            {isGiver ? "Giving" : "Receiving"}
          </span>{" "}
          for <span className="font-bold text-foreground">{shortTopic}</span>
        </p>

        <MatchNote
          explanation={storedNote?.explanation}
          talkingPoint={storedNote?.talkingPoint}
          className="relative mb-5"
        />

        <div className="relative z-20 mt-5 flex flex-wrap items-center gap-2 pointer-events-none [&_button]:pointer-events-auto [&_a]:pointer-events-auto">
          {shouldShowResponseActions ? (
            <>
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  void handleRespond("accept");
                }}
                disabled={responding !== null}
                className="inline-flex items-center gap-2 rounded-sm bg-foreground px-4 py-2.5 text-sm font-bold text-background transition-colors hover:bg-foreground/90 disabled:opacity-50"
              >
                <Check size={15} />
                {responding === "accept" ? "Accepting..." : "Accept"}
              </button>
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  void handleRespond("decline");
                }}
                disabled={responding !== null}
                aria-label="Decline match"
                className="flex h-10 w-10 items-center justify-center rounded-full bg-surface-2 text-muted-foreground transition-colors hover:bg-hover disabled:opacity-50"
              >
                <XIcon size={17} />
              </button>
            </>
          ) : revealed ? (
            <>
              <Link
                href={`/event/${eventId}/dashboard?tab=messages&match=${primaryMatchId}`}
                data-no-card-open
                className="inline-flex items-center gap-2 rounded-sm bg-foreground px-4 py-2.5 text-sm font-bold text-background transition-colors hover:bg-foreground/90"
              >
                <MessageSquare size={16} />
                Message
              </Link>
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  copyEmail();
                }}
                aria-label="Copy email"
                className="flex h-10 w-10 items-center justify-center rounded-full bg-surface-2 text-muted-foreground transition-colors hover:bg-hover"
              >
                {emailCopied ? <Check size={17} /> : <Mail size={17} />}
              </button>
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  void handleMarkConnected();
                }}
                disabled={connected || connecting}
                aria-label={connected ? "Connected" : "I connected with them"}
                className="flex h-10 w-10 items-center justify-center rounded-full bg-surface-2 text-muted-foreground transition-colors hover:bg-hover disabled:text-primary"
              >
                {connected ? <Check size={17} /> : <Star size={17} />}
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                disabled
                data-no-card-open
                className="inline-flex items-center gap-2 rounded-sm bg-foreground px-4 py-2.5 text-sm font-bold text-background opacity-45"
              >
                <MessageSquare size={16} />
                Message
              </button>
              <button
                type="button"
                disabled
                aria-label="Decline match"
                data-no-card-open
                className="flex h-10 w-10 items-center justify-center rounded-full bg-surface-2 text-muted-foreground opacity-45"
              >
                <XIcon size={17} />
              </button>
              <button
                type="button"
                disabled
                aria-label="Save match"
                data-no-card-open
                className="flex h-10 w-10 items-center justify-center rounded-full bg-surface-2 text-muted-foreground opacity-45"
              >
                <Star size={17} />
              </button>
            </>
          )}
        </div>

        {responseMessage && responseMessage.tone === "error" && (
          <p className="mt-3 text-xs font-medium text-danger-fg">
            {responseMessage.text}
          </p>
        )}
      </article>
    );
  }

  // ── PENDING ─────────────────────────────────────────────────────
  if (allPending) {
    return (
      <div
        className={[
          "rounded-lg border-2 overflow-hidden shadow-sm",
          cardBorder,
          cardBg,
        ].join(" ")}
      >
        <div className="p-6 flex items-center gap-3">
          <Users size={16} className="text-muted-foreground/60 shrink-0" />
          <p className="text-sm text-muted-foreground italic">
            You have a new match coming, your organizer is preparing the
            introduction.
          </p>
        </div>
      </div>
    );
  }

  // ── NOTIFIED, receiver sees Accept/Decline, giver sees a holding card ──
  if (hasNotified && !hasUnlocked) {
    return (
      <div
        className={[
          "rounded-lg border-2 overflow-hidden shadow-sm",
          cardBorder,
          cardBg,
        ].join(" ")}
      >
        {/* Role stripe */}
        <div
          className={[
            "flex items-center gap-2 px-5 py-3 border-b",
            "border-primary/10",
          ].join(" ")}
        >
          <span
            className={[
              "inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1 rounded-full border tracking-wide uppercase",
              roleColor,
              roleBg,
            ].join(" ")}
          >
            {roleIcon}
            {roleLabel}
          </span>
          {reasonCount > 1 && (
            <span className="inline-flex items-center rounded-full bg-surface-3 px-2 py-1 text-[11px] font-semibold text-muted-foreground">
              {reasonCount} matched reasons
            </span>
          )}
        </div>

        <div className="p-5 space-y-4">
          {/* H2: one-sentence reason sets context before the raw text. */}
          <WhySentence sentence={whySentence} loading={whyLoading} />

          {/* Give → Dream context, no identity */}
          <MatchReasonBlocks matches={matches} revealed={false} />

          {shouldShowResponseActions ? (
            <>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Contact details will be revealed once you accept{" "}
                {actionableMatches.length === 1
                  ? "this match"
                  : "these matches"}
                .
              </p>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleRespond("accept")}
                  disabled={responding !== null}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 text-sm font-semibold px-4 py-2.5 rounded-sm bg-primary text-primary-foreground hover:bg-primary/90 transition-colors disabled:opacity-50"
                >
                  <Check size={14} />
                  {responding === "accept"
                    ? "Accepting…"
                    : actionableMatches.length === 1
                      ? "Accept Match"
                      : `Accept ${actionableMatches.length} Matches`}
                </button>
                <button
                  type="button"
                  onClick={() => handleRespond("decline")}
                  disabled={responding !== null}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 text-sm font-semibold px-4 py-2.5 rounded-sm bg-surface border border-border text-foreground hover:bg-hover transition-colors disabled:opacity-50"
                >
                  <XIcon size={14} />
                  {responding === "decline"
                    ? "Declining…"
                    : actionableMatches.length === 1
                      ? "Decline Match"
                      : `Decline ${actionableMatches.length} Matches`}
                </button>
              </div>

              {responseMessage && (
                <p
                  className={[
                    "text-xs font-medium",
                    responseMessage.tone === "success"
                      ? "text-success-fg"
                      : "text-danger-fg",
                  ].join(" ")}
                >
                  {responseMessage.text}
                </p>
              )}
            </>
          ) : (
            <p className="text-xs text-muted-foreground italic">
              Waiting for the receiver to accept. Contact details will appear
              once they do.
            </p>
          )}
        </div>
      </div>
    );
  }

  // ── ACCEPTED by this viewer, waiting on the other person ──
  if (allAccepted && waitingOnThem) {
    return (
      <div
        className={[
          "rounded-lg border-2 overflow-hidden shadow-sm",
          cardBorder,
          cardBg,
        ].join(" ")}
      >
        <div className="p-6">
          <p className="text-sm font-semibold text-foreground">
            You accepted. Waiting on {otherName}.
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Contact details are shared once you have both accepted.
          </p>
        </div>
      </div>
    );
  }

  // ── UNLOCKED, full details revealed (default fallthrough) ──
  return (
    <div
      className={[
        "rounded-lg border-2 overflow-hidden shadow-sm",
        cardBorder,
        cardBg,
      ].join(" ")}
    >
      {/* Role stripe */}
      <div
        className={[
          "flex items-center gap-2 px-5 py-3 border-b",
          "border-primary/10",
        ].join(" ")}
      >
        <span
          className={[
            "inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1 rounded-full border tracking-wide uppercase",
            roleColor,
            roleBg,
          ].join(" ")}
        >
          {roleIcon}
          {roleLabel}
        </span>
        {reasonCount > 1 && (
          <span className="inline-flex items-center rounded-full bg-surface-3 px-2 py-1 text-[11px] font-semibold text-muted-foreground">
            {reasonCount} matched reasons
          </span>
        )}
      </div>

      <div className="p-5 space-y-4">
        {/* Headline, what is being given/received (the actual Dream/Give text). */}
        <MatchReasonBlocks matches={matches} revealed />

        {/* Matched person, name, occupation, email, phone */}
        <div className="space-y-2.5">
          <div className="flex items-center gap-3">
            {otherPhotoUrl ? (
              <img
                src={otherPhotoUrl}
                alt={otherName}
                className="w-10 h-10 rounded-full object-cover border-2 border-white shadow shrink-0"
              />
            ) : (
              <div className="w-10 h-10 rounded-full overflow-hidden border-2 border-white shadow shrink-0">
                <Avatar
                  email={otherEmail}
                  size="md"
                  className="w-full h-full"
                />
              </div>
            )}
            <div className="min-w-0">
              <p className="font-bold text-foreground text-base leading-tight truncate font-heading">
                {otherName}
              </p>
              {otherOccupation && (
                <p className="text-xs text-muted-foreground capitalize">
                  {otherOccupation.replace(/_/g, " ")}
                </p>
              )}
            </div>
          </div>

          {/* Optional human-tone reason sentence */}
          <WhySentence sentence={whySentence} loading={whyLoading} />
        </div>

        {/* Role-specific contact message */}
        <p className="text-sm text-foreground/80 leading-relaxed px-1">
          {isGiver
            ? `Call or text ${otherName.split(" ")[0]} to get to know them and figure out the best way to offer what you have.`
            : `Call or text ${otherName.split(" ")[0]} to connect and collect your match... if they don't pick up, send a text.`}
        </p>

        {/* Primary CTA, Call button */}
        {otherPhone ? (
          <div className="space-y-1.5">
            <a
              href={`tel:${otherPhone.replace(/\s+/g, "")}`}
              className="flex items-center justify-center gap-2 w-full px-5 py-3.5 rounded-sm bg-primary text-primary-foreground text-base font-bold hover:bg-primary/90 transition-colors"
            >
              <Phone size={18} />
              Call {otherName.split(" ")[0]}
            </a>
            <p className="text-[11px] text-muted-foreground/60 text-center">
              This person prefers to be reached by call or text.
            </p>
          </div>
        ) : (
          <button
            type="button"
            onClick={copyEmail}
            className="flex items-center justify-center gap-2 w-full px-5 py-3.5 rounded-sm bg-primary text-primary-foreground text-base font-bold hover:bg-primary/90 transition-colors"
          >
            <Mail size={18} />
            {emailCopied ? "Email copied" : `Email ${otherName.split(" ")[0]}`}
          </button>
        )}

        {/* Generate Email, Suggested Intro panel */}
        <GeneratedEmailPanel
          eventId={eventId}
          matchId={primaryMatchId}
          token={token}
        />

        {/* Secondary action buttons */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={copyEmail}
            className={[
              "inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-sm border text-xs font-semibold transition-colors",
              emailCopied
                ? "border-success-bd bg-success-bg text-success-fg"
                : "border-border bg-surface text-foreground hover:bg-hover",
            ].join(" ")}
          >
            {emailCopied ? <Check size={12} /> : <Mail size={12} />}
            {emailCopied ? "Copied" : "Copy Email"}
          </button>

          {otherPhone ? (
            <button
              type="button"
              onClick={copyPhone}
              className={[
                "inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-sm border text-xs font-semibold transition-colors",
                phoneCopied
                  ? "border-success-bd bg-success-bg text-success-fg"
                  : "border-border bg-surface text-foreground hover:bg-hover",
              ].join(" ")}
            >
              {phoneCopied ? <Check size={12} /> : <Phone size={12} />}
              {phoneCopied ? "Copied" : "Copy Phone"}
            </button>
          ) : (
            <div />
          )}
        </div>

        {/* I connected with them */}
        {connected ? (
          <div className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-full border border-success-bd bg-success-bg text-success-fg text-sm font-semibold">
            <Check size={14} />
            Connected
          </div>
        ) : (
          <button
            type="button"
            onClick={handleMarkConnected}
            disabled={connecting}
            className="inline-flex items-center justify-center gap-1.5 w-full px-4 py-2.5 rounded-sm border border-border bg-surface text-foreground text-sm font-semibold hover:bg-hover transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
          >
            <UserCheck size={14} />I connected with them
          </button>
        )}

        {/* Safety message, always shown on unlocked */}
        <div className="flex items-start gap-2 bg-surface-2 border border-border rounded-xl px-3.5 py-3">
          <Lock size={12} className="text-muted-foreground/50 shrink-0 mt-px" />
          <p className="text-[11px] text-muted-foreground leading-snug">
            This is a safe, trusted space. Reach out once and give them time to
            respond.
          </p>
        </div>
      </div>
    </div>
  );
}
