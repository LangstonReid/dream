"use client";

import confetti from "canvas-confetti";
import { Sparkles } from "lucide-react";
import { useEffect, useRef } from "react";

interface StepCompleteProps {
  attendeeEmail: string;
  dreamCount: number;
  giveCount: number;
  eventName: string;
}

export function StepComplete({
  attendeeEmail,
  dreamCount,
  giveCount,
  eventName,
}: StepCompleteProps) {
  // Read the event's accent color from the nearest ancestor so white-labeled
  // events fire confetti in their own brand color instead of Dream orange
  // (spec J). Falls back to Dream orange when no override is in effect.
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const accent =
      (containerRef.current &&
        getComputedStyle(containerRef.current)
          .getPropertyValue("--primary")
          .trim()) ||
      "#f97316";

    confetti({
      particleCount: 130,
      spread: 80,
      origin: { y: 0.55 },
      colors: [accent, accent, "#fbbf24", "#1a1a1a", "#ffffff"],
    });
    setTimeout(() => {
      confetti({
        particleCount: 60,
        spread: 130,
        origin: { y: 0.5 },
        colors: [accent, "#fbbf24", "#ffffff"],
      });
    }, 350);
  }, []);

  return (
    <div
      ref={containerRef}
      className="min-h-screen bg-background flex items-center justify-center p-6 relative overflow-hidden"
    >
      {/* Decorative blurs — all CSS-var-backed so they tint with the event accent */}
      <div className="absolute top-1/4 left-1/4 w-72 h-72 bg-primary/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-1/4 right-1/4 w-56 h-56 bg-primary/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute top-1/2 right-1/3 w-40 h-40 bg-primary/5 rounded-full blur-2xl pointer-events-none" />

      <div
        className="max-w-lg w-full text-center relative z-10"
        style={{ animation: "fadeScaleIn 0.5s ease-out both" }}
      >
        {/* Icon */}
        <div className="flex justify-center mb-8">
          <div className="w-24 h-24 rounded-3xl bg-primary/10 flex items-center justify-center animate-bounce">
            <Sparkles size={48} className="text-primary" />
          </div>
        </div>

        {/* Headline */}
        <h1 className="text-5xl font-black tracking-tight bg-gradient-to-r from-primary to-foreground bg-clip-text text-transparent mb-3 leading-tight">
          You're all set!
        </h1>

        {/* Event name */}
        <p className="text-lg font-semibold text-foreground mb-6">{eventName}</p>

        {/* Summary badges */}
        <div className="flex items-center justify-center gap-3 mb-10">
          <span className="text-sm bg-primary/10 text-primary font-semibold px-4 py-1.5 rounded-full">
            {dreamCount} {dreamCount === 1 ? "Dream" : "Dreams"}
          </span>
          <span className="text-muted-foreground">·</span>
          <span className="text-sm bg-primary/10 text-primary font-semibold px-4 py-1.5 rounded-full">
            {giveCount} {giveCount === 1 ? "Give" : "Gives"}
          </span>
        </div>

        {/* Email note */}
        <p className="text-muted-foreground text-sm leading-relaxed">
          We&apos;ve sent a link to{" "}
          <strong className="text-foreground">{attendeeEmail}</strong>.<br />
          Open it to access your personal event dashboard.
        </p>
      </div>
    </div>
  );
}
