"use client";

import { useState } from "react";

import { Button } from "@/components/atoms/button/button";

interface ConnectedFormProps {
  matchId: string;
  token: string;
}

const MAX_NOTE_LENGTH = 160;

export function ConnectedForm({ matchId, token }: ConnectedFormProps) {
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(skip = false) {
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch(`/api/matches/${matchId}/outcome`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token,
          action: "connected",
          note: skip ? "" : note.trim(),
        }),
      });
      const json = await res.json();
      if (!json.success) {
        setError(json.message ?? "Something went wrong. Please try again.");
        return;
      }
      setDone(true);
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  if (done) {
    return (
      <div className="text-center space-y-2 py-2">
        <p className="text-sm font-medium text-foreground">
          Thanks for letting us know.
        </p>
        <p className="text-xs text-muted-foreground">You can close this tab.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <label
          htmlFor="outcome-note"
          className="text-sm font-medium text-foreground"
        >
          One-line note (optional)
        </label>
        <textarea
          id="outcome-note"
          value={note}
          onChange={(e) => setNote(e.target.value.slice(0, MAX_NOTE_LENGTH))}
          rows={3}
          maxLength={MAX_NOTE_LENGTH}
          placeholder="What came of it?"
          className="w-full px-4 py-2.5 text-sm bg-surface-2 border border-border rounded-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 resize-none"
        />
        <p className="text-[11px] text-muted-foreground text-right">
          {note.length} / {MAX_NOTE_LENGTH}
        </p>
      </div>

      {error && <p className="text-sm text-destructive">{error}</p>}

      <div className="flex flex-col-reverse sm:flex-row gap-2">
        <Button
          type="button"
          variant="outline"
          size="lg"
          className="w-full sm:w-auto"
          onClick={() => submit(true)}
          disabled={submitting}
        >
          Skip
        </Button>
        <Button
          type="button"
          variant="primary"
          size="lg"
          className="w-full sm:flex-1"
          onClick={() => submit(false)}
          disabled={submitting}
        >
          {submitting ? "Saving…" : "Submit"}
        </Button>
      </div>
    </div>
  );
}
