"use client";

import { Loader2 } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/atoms/button/button";
import type { ApiResponse } from "@/types";

interface StepEmailCaptureProps {
  eventId: string;
  firstName: string;
  onNext: (email: string, token: string) => void;
  onBack: () => void;
}

export function StepEmailCapture({
  eventId,
  firstName,
  onNext,
  onBack,
}: StepEmailCaptureProps) {
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canContinue = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());

  async function handleSubmit() {
    if (!canContinue || submitting) return;
    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch(`/api/event/${eventId}/public-join`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: firstName, email: email.trim() }),
      });
      const json = (await res.json()) as ApiResponse<{
        token: string;
        existing: boolean;
      }>;

      if (!json.success || !json.data) {
        setError(json.message ?? "Something went wrong. Please try again.");
        return;
      }

      onNext(email.trim(), json.data.token);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-6 py-12">
      <div className="max-w-sm w-full space-y-6">
        <div>
          <h1 className="text-2xl font-bold bg-gradient-to-r from-primary to-foreground bg-clip-text text-transparent mb-1">
            Where should we send your matches?
          </h1>
          <p className="text-sm text-muted-foreground">
            We&apos;ll send introductions here as the room fills up.
          </p>
        </div>

        <div className="space-y-3">
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && canContinue) handleSubmit();
            }}
            placeholder="you@example.com"
            autoFocus
            autoComplete="email"
            className="w-full px-4 py-3 text-base border border-border rounded-sm bg-surface-2 text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary/50 transition-colors"
          />

          {error && (
            <p className="text-xs text-destructive bg-destructive/10 border border-destructive/20 rounded-lg px-3 py-2">
              {error}
            </p>
          )}

          <Button
            type="button"
            variant="primary"
            size="lg"
            className="w-full flex items-center justify-center gap-2"
            disabled={!canContinue || submitting}
            onClick={handleSubmit}
          >
            {submitting ? (
              <>
                <Loader2 size={15} className="animate-spin" />
                Continuing…
              </>
            ) : (
              "Continue →"
            )}
          </Button>

          <button
            type="button"
            onClick={onBack}
            disabled={submitting}
            className="w-full text-sm text-muted-foreground hover:text-foreground transition-colors py-1"
          >
            ← Back
          </button>
        </div>

        <p className="text-xs text-muted-foreground/60 text-center leading-relaxed">
          By continuing, you agree the organizer can match you with other
          attendees based on what you share. Your information is private and
          never shared without your permission.
        </p>
      </div>
    </div>
  );
}
