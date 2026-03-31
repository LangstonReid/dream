"use client";

import { useState, useEffect } from "react";
import { Mail, Copy, Check, Lock, Gift, Star } from "lucide-react";

import { Avatar } from "@/components/atoms/avatar";
import type { MatchStatus } from "@/types/entities";

interface AttendeeMatchCardProps {
  matchId: string;
  eventId: string;
  token: string;
  role: "giver" | "receiver";
  status: MatchStatus;
  otherName: string;
  otherEmail: string;
  otherPhotoUrl: string | null;
  otherOccupation: string | null;
}

export function AttendeeMatchCard({
  matchId,
  eventId,
  token,
  role,
  status,
  otherName,
  otherEmail,
  otherPhotoUrl,
  otherOccupation,
}: AttendeeMatchCardProps): React.ReactElement {
  const isGiver = role === "giver";

  // Email copy state
  const [emailCopied, setEmailCopied] = useState(false);

  // AI draft state
  const [draft, setDraft] = useState<string | null>(null);
  const [draftLoading, setDraftLoading] = useState(true);
  const [draftError, setDraftError] = useState<string | null>(null);
  const [draftCopied, setDraftCopied] = useState(false);

  // Load AI draft on mount
  useEffect(() => {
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
              "Draft could not be generated at this time. You can still reach out using the email address above."
          );
        }
      })
      .catch(() => {
        if (!cancelled) {
          setDraftError(
            "Draft could not be generated at this time. You can still reach out using the email address above."
          );
        }
      })
      .finally(() => {
        if (!cancelled) setDraftLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [matchId, eventId, token]);

  function copyEmail() {
    navigator.clipboard.writeText(otherEmail).then(() => {
      setEmailCopied(true);
      setTimeout(() => setEmailCopied(false), 2000);
    });
  }

  function copyDraft() {
    if (!draft) return;
    navigator.clipboard.writeText(draft).then(() => {
      setDraftCopied(true);
      setTimeout(() => setDraftCopied(false), 3000);
    });
  }

  // Visual treatment
  const cardBorder = isGiver ? "border-orange-200" : "border-blue-200";
  const cardBg = isGiver ? "bg-orange-50/40" : "bg-blue-50/40";
  const roleColor = isGiver ? "text-orange-600" : "text-blue-600";
  const roleBg = isGiver ? "bg-orange-100" : "bg-blue-100";
  const roleIcon = isGiver ? (
    <Gift size={12} className="shrink-0" />
  ) : (
    <Star size={12} className="shrink-0" />
  );
  const roleLabel = isGiver ? "You are giving" : "You are receiving";

  return (
    <div
      className={[
        "rounded-2xl border p-5 space-y-4",
        cardBorder,
        cardBg,
      ].join(" ")}
    >
      {/* Role badge */}
      <div className="flex items-center gap-1.5">
        <span
          className={[
            "inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-full",
            roleColor,
            roleBg,
          ].join(" ")}
        >
          {roleIcon}
          {roleLabel}
        </span>
      </div>

      {/* Matched person */}
      <div className="flex items-start gap-4">
        {/* Photo */}
        <div className="shrink-0">
          {otherPhotoUrl ? (
            <img
              src={otherPhotoUrl}
              alt={otherName}
              className="w-14 h-14 rounded-xl object-cover border border-border/50"
            />
          ) : (
            <div className="w-14 h-14 rounded-xl overflow-hidden">
              <Avatar email={otherEmail} size="lg" className="w-full h-full" />
            </div>
          )}
        </div>

        {/* Name + email */}
        <div className="flex-1 min-w-0 space-y-1.5">
          <div>
            <p className="font-semibold text-foreground leading-tight">{otherName}</p>
            {otherOccupation && (
              <p className="text-xs text-muted-foreground capitalize mt-0.5">
                {otherOccupation.replace(/_/g, " ")}
              </p>
            )}
          </div>

          {/* Email row */}
          <div className="flex items-center gap-2 flex-wrap">
            <a
              href={`mailto:${otherEmail}`}
              className="flex items-center gap-1.5 text-xs text-primary hover:underline"
            >
              <Mail size={11} className="shrink-0" />
              {otherEmail}
            </a>
            <button
              type="button"
              onClick={copyEmail}
              title="Copy email"
              className="text-muted-foreground hover:text-foreground transition-colors"
            >
              {emailCopied ? (
                <Check size={13} className="text-green-500" />
              ) : (
                <Copy size={13} />
              )}
            </button>
          </div>

          {emailCopied && (
            <p className="text-[11px] text-green-600 font-medium">Email copied!</p>
          )}
        </div>
      </div>

      {/* AI Draft section */}
      <div className="border-t border-black/[0.06] pt-4 space-y-2.5">
        <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground/60">
          AI-generated draft
        </p>

        {draftLoading ? (
          <div className="space-y-1.5 animate-pulse">
            <div className="h-3 bg-black/[0.06] rounded w-full" />
            <div className="h-3 bg-black/[0.06] rounded w-5/6" />
            <div className="h-3 bg-black/[0.06] rounded w-4/6" />
          </div>
        ) : draftError ? (
          <p className="text-xs text-muted-foreground/60 italic">{draftError}</p>
        ) : (
          <p className="text-sm text-foreground leading-relaxed whitespace-pre-wrap">
            {draft}
          </p>
        )}

        {/* Copy Draft button */}
        <button
          type="button"
          onClick={copyDraft}
          disabled={draftLoading || !!draftError || !draft}
          className={[
            "inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg border transition-colors",
            draftLoading || !!draftError || !draft
              ? "opacity-40 cursor-not-allowed border-border text-muted-foreground"
              : "border-border text-foreground hover:bg-black/[0.04]",
          ].join(" ")}
        >
          {draftCopied ? (
            <Check size={13} className="text-green-500" />
          ) : (
            <Copy size={13} />
          )}
          {draftCopied ? "Copied!" : "Copy Draft"}
        </button>

        {draftCopied && (
          <p className="text-[11px] text-green-600 font-medium">
            Draft copied! Open your email app and paste to send.
          </p>
        )}
      </div>

      {/* Safety message — accepted matches only */}
      {status === "accepted" && (
        <div className="border-t border-black/[0.06] pt-4">
          <div className="flex items-start gap-2 bg-white/70 border border-black/[0.06] rounded-xl px-3 py-2.5">
            <Lock size={13} className="text-muted-foreground/50 shrink-0 mt-px" />
            <p className="text-[11px] text-muted-foreground leading-snug">
              This is a safe, trusted space. Reach out once and give them time to
              respond.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
