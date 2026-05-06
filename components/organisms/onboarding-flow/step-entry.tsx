"use client";

import { useState } from "react";

import { Button } from "@/components/atoms/button/button";
import { WhitelabelHeader } from "@/components/atoms/whitelabel-header/whitelabel-header";

interface StepEntryProps {
  eventName: string;
  logoUrl?: string | null;
  pathType: "invited" | "public";
  initialFirstName?: string;
  onNext: (firstName: string) => void;
}

export function StepEntry({
  eventName,
  logoUrl,
  pathType,
  initialFirstName = "",
  onNext,
}: StepEntryProps) {
  const [firstName, setFirstName] = useState(initialFirstName);

  const canContinue = firstName.trim().length >= 1;

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <WhitelabelHeader
        logoUrl={logoUrl}
        eventName={eventName}
        className="bg-background border-b border-border/60"
      />

      <div className="flex-1 flex items-center justify-center px-6 py-12">
        <div className="max-w-md w-full text-center space-y-8">
          {/* Event name */}
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground/70 mb-2">
              {pathType === "invited" ? "You're invited" : "Join the room"}
            </p>
            <h1 className="text-3xl font-black tracking-tight text-foreground leading-tight mb-4">
              {eventName}
            </h1>
            <p className="text-base text-muted-foreground leading-relaxed">
              Tell us your Dreams. Someone in this room can make them real.
            </p>
          </div>

          {/* First name entry */}
          <div className="space-y-3">
            <input
              type="text"
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && canContinue) onNext(firstName.trim());
              }}
              placeholder="Your first name"
              autoFocus
              autoComplete="given-name"
              className="w-full px-4 py-3 text-base border border-border rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary/50 transition-colors text-center"
            />

            <Button
              type="button"
              variant="primary"
              size="lg"
              className="w-full"
              disabled={!canContinue}
              onClick={() => onNext(firstName.trim())}
            >
              {pathType === "invited" ? "Get started" : `Join ${eventName}`}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
