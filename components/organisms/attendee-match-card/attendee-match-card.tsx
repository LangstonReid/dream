"use client";

import {
  Check,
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

  const [emailCopied, setEmailCopied] = useState(false);
  const [phoneCopied, setPhoneCopied] = useState(false);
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
  const cardBorder = "border-primary/20";
  const cardBg = "bg-gradient-to-br from-primary/[0.04] to-primary/[0.08]";
  const roleColor = "text-primary";
  const roleBg = "bg-primary/10 border-primary/20";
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
      </div>

      <div className="p-5 space-y-4">
        {/* Headline — what is being given/received (the actual Dream/Give text). */}
        <div className="bg-white/70 border border-black/[0.07] rounded-xl p-4 space-y-3">
          {giveText && (
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/70 mb-1">
                {isGiver ? "You're giving" : "They're giving"}
              </p>
              <p className="text-sm text-foreground leading-snug">{giveText}</p>
            </div>
          )}
          {dreamText && (
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/70 mb-1">
                {isGiver ? "Their dream" : "Your dream"}
              </p>
              <p className="text-sm text-foreground leading-snug">
                {dreamText}
              </p>
            </div>
          )}
        </div>

        {/* Matched person — name, occupation, email, phone */}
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
              <p className="font-bold text-foreground text-base leading-tight truncate">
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

        {/* Primary CTA — Call button */}
        {otherPhone ? (
          <div className="space-y-1.5">
            <a
              href={`tel:${otherPhone.replace(/\s+/g, "")}`}
              className="flex items-center justify-center gap-2 w-full px-5 py-3.5 rounded-xl bg-primary text-white text-base font-bold hover:bg-primary/90 transition-colors"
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
            className="flex items-center justify-center gap-2 w-full px-5 py-3.5 rounded-xl bg-primary text-white text-base font-bold hover:bg-primary/90 transition-colors"
          >
            <Mail size={18} />
            {emailCopied ? "Email copied" : `Email ${otherName.split(" ")[0]}`}
          </button>
        )}

        {/* Generate Email — Suggested Intro panel */}
        <GeneratedEmailPanel
          eventId={eventId}
          matchId={matchId}
          token={token}
        />

        {/* Secondary action buttons */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={copyEmail}
            className={[
              "inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold transition-colors",
              emailCopied
                ? "border-green-500/30 bg-green-500/10 text-green-700"
                : "border-border bg-white text-foreground hover:bg-black/5",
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
                "inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold transition-colors",
                phoneCopied
                  ? "border-green-500/30 bg-green-500/10 text-green-700"
                  : "border-border bg-white text-foreground hover:bg-black/5",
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
          <div className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl border border-green-500/30 bg-green-500/10 text-green-700 text-sm font-semibold">
            <Check size={14} />
            Connected
          </div>
        ) : (
          <button
            type="button"
            onClick={handleMarkConnected}
            disabled={connecting}
            className="inline-flex items-center justify-center gap-1.5 w-full px-4 py-2.5 rounded-xl border border-border bg-white text-foreground text-sm font-semibold hover:bg-black/5 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
          >
            <UserCheck size={14} />
            I connected with them
          </button>
        )}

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
