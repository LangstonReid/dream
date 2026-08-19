"use client";

import { Check, MessageSquare, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

interface AttendeeMatchDetailActionsProps {
  eventId: string;
  matchId: string;
  token: string;
  otherFirstName: string;
  canRespond: boolean;
  revealed: boolean;
}

export function AttendeeMatchDetailActions({
  eventId,
  matchId,
  token,
  otherFirstName,
  canRespond,
  revealed,
}: AttendeeMatchDetailActionsProps): React.ReactElement {
  const router = useRouter();
  const [busy, setBusy] = useState<"accept" | "skip" | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function respond(action: "accept" | "decline") {
    setBusy(action === "accept" ? "accept" : "skip");
    setError(null);

    const res = await fetch(
      `/api/event/${eventId}/matches/${matchId}/respond`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, action }),
      },
    );
    const json = (await res.json().catch(() => null)) as {
      success?: boolean;
      message?: string;
    } | null;

    if (!res.ok || !json?.success) {
      setError(json?.message ?? "Action failed. Please try again.");
      setBusy(null);
      return;
    }

    if (action === "decline") {
      router.push(
        `/event/${eventId}/dashboard?token=${encodeURIComponent(token)}`,
      );
      return;
    }

    router.refresh();
    setBusy(null);
  }

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        {revealed ? (
          <a
            href={`/event/${eventId}/dashboard?token=${encodeURIComponent(token)}&tab=messages&match=${matchId}`}
            className="inline-flex items-center gap-2 rounded-sm bg-foreground px-5 py-3 text-sm font-bold text-background transition-colors hover:bg-foreground/90"
          >
            <MessageSquare size={17} />
            Message {otherFirstName}
          </a>
        ) : canRespond ? (
          <button
            type="button"
            onClick={() => void respond("accept")}
            disabled={busy !== null}
            className="inline-flex items-center gap-2 rounded-sm bg-foreground px-5 py-3 text-sm font-bold text-background transition-colors hover:bg-foreground/90 disabled:opacity-50"
          >
            <Check size={17} />
            {busy === "accept" ? "Accepting..." : "Accept match"}
          </button>
        ) : (
          <button
            type="button"
            disabled
            className="inline-flex items-center gap-2 rounded-sm bg-foreground px-5 py-3 text-sm font-bold text-background opacity-45"
          >
            <MessageSquare size={17} />
            Message {otherFirstName}
          </button>
        )}

        {!revealed && canRespond && (
          <button
            type="button"
            onClick={() => void respond("decline")}
            disabled={busy !== null}
            className="inline-flex items-center gap-2 rounded-sm border border-border bg-surface px-5 py-3 text-sm font-bold text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground disabled:opacity-45"
          >
            <X size={17} />
            {busy === "skip" ? "Skipping..." : "Skip this match"}
          </button>
        )}
      </div>

      {error && (
        <p className="mt-3 text-xs font-medium text-danger-fg">{error}</p>
      )}
    </div>
  );
}
