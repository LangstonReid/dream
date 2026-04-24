"use client";

import {
  Check,
  Copy,
  Gift,
  Lock,
  Mail,
  Phone,
  Sparkles,
  Star,
  UserCheck,
  X as XIcon,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { Avatar } from "@/components/atoms/avatar";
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
    // Observational — swallow failures silently.
  });
}

/** Renders the one-sentence match reason (spec H2). Stays quiet during the
 *  initial fetch instead of showing placeholder text that would read like
 *  "AI is thinking" — the goal is to feel like natural editorial copy. */
function WhySentence({
  sentence,
  loading,
}: {
  sentence: string | null;
  loading: boolean;
}): React.ReactElement | null {
  if (loading) {
    return <div className="h-3 w-3/4 rounded bg-black/[0.06] animate-pulse" />;
  }
  if (!sentence) return null;
  return <p className="text-sm text-foreground/80 leading-snug">{sentence}</p>;
}

interface AttendeeMatchCardProps {
  matchId: string;
  eventId: string;
  token: string;
  role: "giver" | "receiver";
  status: MatchStatus;
  otherName: string;
  otherEmail: string;
  otherPhone: string | null;
  otherPhotoUrl: string | null;
  otherOccupation: string | null;
  giveText: string | null;
  dreamText: string | null;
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
  matchId,
  eventId,
  token,
  role,
  status,
  otherName,
  otherEmail,
  otherPhone,
  otherPhotoUrl,
  otherOccupation,
  giveText,
  dreamText,
}: AttendeeMatchCardProps): React.ReactElement {
  const router = useRouter();
  const isGiver = role === "giver";
  const isUnlocked = status === "unlocked";

  const [emailCopied, setEmailCopied] = useState(false);
  const [phoneCopied, setPhoneCopied] = useState(false);
  const [draft, setDraft] = useState<string | null>(null);
  const [draftLoading, setDraftLoading] = useState(false);
  const [draftError, setDraftError] = useState<string | null>(null);
  const [draftCopied, setDraftCopied] = useState(false);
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
  // — server dedupes per (attendee, match) so repeat taps across sessions don't
  // double-count, but we don't bother fetching prior state on mount.
  const [connected, setConnected] = useState(false);
  const [connecting, setConnecting] = useState(false);

  // Observational: log that the attendee opened this match. Server-side dedup
  // means this only inserts one row per (attendee, matchId) lifetime.
  useEffect(() => {
    logAttendeeActivity(
      eventId,
      token,
      ACTIVITY_ACTIONS.ATTENDEE_MATCH_OPENED,
      matchId,
    );
  }, [eventId, token, matchId]);

  // Fetch the one-sentence match reason. We kick this off regardless of
  // status so the sentence is ready the moment the card displays it.
  useEffect(() => {
    let cancelled = false;
    setWhyLoading(true);
    fetch(
      `/api/event/${eventId}/matches/${matchId}/why?token=${encodeURIComponent(token)}`,
    )
      .then((r) => r.json())
      .then((json: { success: boolean; data?: { sentence: string } }) => {
        if (cancelled) return;
        if (json.success && json.data?.sentence) {
          setWhySentence(json.data.sentence);
        }
      })
      .catch(() => {
        // Non-fatal — the sentence is a nice-to-have. The card still works
        // without it.
      })
      .finally(() => {
        if (!cancelled) setWhyLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [eventId, matchId, token]);

  // Only fetch the AI intro draft once the match is unlocked.
  useEffect(() => {
    if (!isUnlocked) return;
    let cancelled = false;
    setDraftLoading(true);
    setDraftError(null);

    fetch(`/api/event/${eventId}/ai-draft`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, matchId }),
    })
      .then((res) => res.json())
      .then((json) => {
        if (cancelled) return;
        if (json.success && json.data?.draft) {
          setDraft(json.data.draft);
        } else {
          setDraftError(
            json.message ??
              "No draft available right now. You can still reach out using the email address above.",
          );
        }
      })
      .catch(() => {
        if (!cancelled)
          setDraftError(
            "No draft available right now. You can still reach out using the email address above.",
          );
      })
      .finally(() => {
        if (!cancelled) setDraftLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [matchId, eventId, token, isUnlocked]);

  function copyEmail() {
    navigator.clipboard.writeText(otherEmail).then(() => {
      setEmailCopied(true);
      setTimeout(() => setEmailCopied(false), 2000);
      logAttendeeActivity(
        eventId,
        token,
        ACTIVITY_ACTIONS.ATTENDEE_CONTACT_COPIED,
        matchId,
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
        matchId,
      );
    });
  }

  function copyDraft() {
    if (!draft) return;
    navigator.clipboard.writeText(draft).then(() => {
      setDraftCopied(true);
      setTimeout(() => setDraftCopied(false), 3000);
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
        matchId,
      );
      setConnected(true);
    } finally {
      setConnecting(false);
    }
  }

  async function handleRespond(action: "accept" | "decline") {
    setResponding(action);
    setResponseMessage(null);
    const result = await respondToMatch({ eventId, matchId, token, action });
    if (result.success) {
      setResponseMessage({ text: result.message, tone: "success" });
      // Re-fetch the server-rendered page so status flips and identity reveals.
      router.refresh();
    } else {
      setResponseMessage({ text: result.message, tone: "error" });
      setResponding(null);
    }
  }

  // Visual treatment shared across states
  const cardBorder = isGiver ? "border-orange-200" : "border-blue-200";
  const cardBg = isGiver
    ? "bg-gradient-to-br from-orange-50/60 to-amber-50/40"
    : "bg-gradient-to-br from-blue-50/60 to-indigo-50/40";
  const roleColor = isGiver ? "text-orange-700" : "text-blue-700";
  const roleBg = isGiver
    ? "bg-orange-100 border-orange-200"
    : "bg-blue-100 border-blue-200";
  const roleLabel = isGiver ? "You are giving" : "You are receiving";
  const roleIcon = isGiver ? (
    <Gift size={11} className="shrink-0" />
  ) : (
    <Star size={11} className="shrink-0" />
  );

  // ── PENDING ─────────────────────────────────────────────────────
  if (status === "pending") {
    return (
      <div
        className={[
          "rounded-2xl border-2 overflow-hidden shadow-sm",
          cardBorder,
          cardBg,
        ].join(" ")}
      >
        <div className="p-6 flex items-center gap-3">
          <Sparkles size={16} className="text-muted-foreground/60 shrink-0" />
          <p className="text-sm text-muted-foreground italic">
            You have a new match coming — your organizer is preparing the
            introduction.
          </p>
        </div>
      </div>
    );
  }

  // ── NOTIFIED — receiver sees Accept/Decline, giver sees a holding card ──
  if (status === "notified") {
    const canRespond = !isGiver; // only the receiver can act
    return (
      <div
        className={[
          "rounded-2xl border-2 overflow-hidden shadow-sm",
          cardBorder,
          cardBg,
        ].join(" ")}
      >
        {/* Role stripe */}
        <div
          className={[
            "flex items-center gap-2 px-5 py-3 border-b",
            isGiver ? "border-orange-200/60" : "border-blue-200/60",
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
        </div>

        <div className="p-5 space-y-4">
          {/* H2: one-sentence reason sets context before the raw text. */}
          <WhySentence sentence={whySentence} loading={whyLoading} />

          {/* Give → Dream context — no identity */}
          {(giveText || dreamText) && (
            <div className="bg-white/70 border border-black/[0.07] rounded-xl p-4 space-y-3">
              {giveText && (
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/70 mb-1">
                    The Give
                  </p>
                  <p className="text-sm text-foreground leading-snug">
                    {giveText}
                  </p>
                </div>
              )}
              {dreamText && (
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/70 mb-1">
                    The Dream
                  </p>
                  <p className="text-sm text-foreground leading-snug">
                    {dreamText}
                  </p>
                </div>
              )}
            </div>
          )}

          {canRespond ? (
            <>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Contact details will be revealed once you accept this match.
              </p>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleRespond("accept")}
                  disabled={responding !== null}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 text-sm font-semibold px-4 py-2.5 rounded-xl bg-primary text-white hover:bg-primary/90 transition-colors disabled:opacity-50"
                >
                  <Check size={14} />
                  {responding === "accept" ? "Accepting…" : "Accept Match"}
                </button>
                <button
                  type="button"
                  onClick={() => handleRespond("decline")}
                  disabled={responding !== null}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 text-sm font-semibold px-4 py-2.5 rounded-xl bg-white border border-border text-foreground hover:bg-black/5 transition-colors disabled:opacity-50"
                >
                  <XIcon size={14} />
                  {responding === "decline" ? "Declining…" : "Decline Match"}
                </button>
              </div>

              {responseMessage && (
                <p
                  className={[
                    "text-xs font-medium",
                    responseMessage.tone === "success"
                      ? "text-green-600"
                      : "text-red-600",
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

  // ── ACCEPTED — transient state, server immediately moves to unlocked ──
  if (status === "accepted") {
    return (
      <div
        className={[
          "rounded-2xl border-2 overflow-hidden shadow-sm",
          cardBorder,
          cardBg,
        ].join(" ")}
      >
        <div className="p-6 flex items-center gap-3">
          <div className="w-3 h-3 rounded-full border-2 border-primary border-t-transparent animate-spin" />
          <p className="text-sm text-muted-foreground">
            Finalizing your match…
          </p>
        </div>
      </div>
    );
  }

  // ── UNLOCKED — full details revealed (default fallthrough) ──
  return (
    <div
      className={[
        "rounded-2xl border-2 overflow-hidden shadow-sm",
        cardBorder,
        cardBg,
      ].join(" ")}
    >
      {/* Role stripe */}
      <div
        className={[
          "flex items-center gap-2 px-5 py-3 border-b",
          isGiver ? "border-orange-200/60" : "border-blue-200/60",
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
      </div>

      <div className="p-5 space-y-4">
        {/* Matched person — H1: small circular avatar + name on one line */}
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
            <p className="font-bold text-foreground text-base leading-tight truncate">
              {otherName}
            </p>
          </div>

          {/* H2: one-sentence reason, placed directly below avatar/name */}
          <WhySentence sentence={whySentence} loading={whyLoading} />

          <div className="space-y-1.5 pt-1">
            {otherOccupation && (
              <p className="text-xs text-muted-foreground capitalize">
                {otherOccupation.replace(/_/g, " ")}
              </p>
            )}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
              <a
                href={`mailto:${otherEmail}`}
                className="flex items-center gap-1.5 text-xs text-primary hover:underline font-medium"
              >
                <Mail size={11} className="shrink-0" />
                {otherEmail}
              </a>
              {otherPhone && (
                <a
                  href={`tel:${otherPhone.replace(/\s+/g, "")}`}
                  className="flex items-center gap-1.5 text-xs text-primary hover:underline font-medium"
                >
                  <Phone size={11} className="shrink-0" />
                  {otherPhone}
                </a>
              )}
            </div>
          </div>
        </div>

        {/* Suggested intro section */}
        <div className="bg-white/70 border border-black/[0.07] rounded-xl p-4 space-y-3">
          <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/70">
            Suggested Intro
          </p>

          {draftLoading ? (
            <div className="space-y-2 animate-pulse">
              <div className="h-3 bg-black/[0.07] rounded w-full" />
              <div className="h-3 bg-black/[0.07] rounded w-5/6" />
              <div className="h-3 bg-black/[0.07] rounded w-4/6" />
              <div className="h-3 bg-black/[0.07] rounded w-3/6" />
            </div>
          ) : draftError ? (
            <p className="text-xs text-muted-foreground/60 italic leading-relaxed">
              {draftError}
            </p>
          ) : (
            <p className="text-sm text-foreground leading-relaxed whitespace-pre-wrap">
              {draft}
            </p>
          )}

          <div className="pt-0.5 space-y-1.5">
            <button
              type="button"
              onClick={copyDraft}
              disabled={draftLoading || !!draftError || !draft}
              className={[
                "inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg border transition-colors",
                draftLoading || !!draftError || !draft
                  ? "opacity-40 cursor-not-allowed border-border text-muted-foreground"
                  : "border-border text-foreground hover:bg-black/5",
              ].join(" ")}
            >
              {draftCopied ? (
                <Check size={12} className="text-green-500" />
              ) : (
                <Copy size={12} />
              )}
              {draftCopied ? "Copied!" : "Copy Draft"}
            </button>
            {draftCopied && (
              <p className="text-[11px] text-green-600 font-semibold">
                Draft copied! Open your email app and paste to send.
              </p>
            )}
          </div>
        </div>

        {/* Generate Email (spec I) */}
        <GeneratedEmailPanel
          eventId={eventId}
          matchId={matchId}
          token={token}
        />

        {/* Action buttons (spec K1) — grouped row at bottom of card */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <button
            type="button"
            onClick={copyEmail}
            className={[
              "inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl border text-sm font-semibold transition-colors",
              emailCopied
                ? "border-green-500/30 bg-green-500/10 text-green-700"
                : "border-border bg-white text-foreground hover:bg-black/5",
            ].join(" ")}
          >
            {emailCopied ? <Check size={14} /> : <Mail size={14} />}
            {emailCopied ? "Email copied" : "Copy Email"}
          </button>

          {otherPhone && (
            <button
              type="button"
              onClick={copyPhone}
              className={[
                "inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl border text-sm font-semibold transition-colors",
                phoneCopied
                  ? "border-green-500/30 bg-green-500/10 text-green-700"
                  : "border-border bg-white text-foreground hover:bg-black/5",
              ].join(" ")}
            >
              {phoneCopied ? <Check size={14} /> : <Phone size={14} />}
              {phoneCopied ? "Phone copied" : "Copy Phone"}
            </button>
          )}

          {connected ? (
            <div
              className={[
                "inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl border border-green-500/30 bg-green-500/10 text-green-700 text-sm font-semibold",
                otherPhone ? "sm:col-span-2" : "",
              ].join(" ")}
            >
              <Check size={14} />
              Connected
            </div>
          ) : (
            <button
              type="button"
              onClick={handleMarkConnected}
              disabled={connecting}
              className={[
                "inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl border border-border bg-white text-foreground text-sm font-semibold hover:bg-black/5 transition-colors disabled:opacity-60 disabled:cursor-not-allowed",
                otherPhone ? "sm:col-span-2" : "",
              ].join(" ")}
            >
              <UserCheck size={14} />
              I connected with them
            </button>
          )}
        </div>

        {/* Safety message — always shown on unlocked */}
        <div className="flex items-start gap-2 bg-white/60 border border-black/[0.06] rounded-xl px-3.5 py-3">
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
