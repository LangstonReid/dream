"use client";

import confetti from "canvas-confetti";
import { useEffect, useRef, useState } from "react";

interface CelebrationProps {
  /** Headline shown in the centered card. */
  title: string;
  /** Sub-line shown below the title. */
  subtitle?: string;
  /** Time before the overlay auto-dismisses, in ms. Default 3500ms. */
  durationMs?: number;
  /** Called when the overlay finishes its dismiss animation. */
  onDismissed?: () => void;
  /** When false, the overlay never renders (useful for query-param gating). */
  show?: boolean;
}

/**
 * Full-screen confetti burst + centered card. Reads --primary from the nearest
 * ancestor so white-labeled events fire confetti in the organizer's brand
 * color; falls back to Dream Orange.
 *
 * Auto-dismisses after `durationMs`. Click anywhere to dismiss early.
 */
export function Celebration({
  title,
  subtitle,
  durationMs = 3500,
  onDismissed,
  show = true,
}: CelebrationProps): React.ReactElement | null {
  const containerRef = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<"in" | "out" | "gone">(
    show ? "in" : "gone",
  );

  useEffect(() => {
    if (!show) return;

    const accent =
      (containerRef.current &&
        getComputedStyle(containerRef.current)
          .getPropertyValue("--primary")
          .trim()) ||
      "#f97316";

    const palette = [accent, accent, "#fbbf24", "#0b0b0b", "#ffffff"];

    confetti({
      particleCount: 160,
      spread: 90,
      startVelocity: 55,
      origin: { y: 0.6 },
      colors: palette,
    });
    const t1 = setTimeout(() => {
      confetti({
        particleCount: 80,
        spread: 130,
        origin: { x: 0.2, y: 0.55 },
        colors: palette,
      });
      confetti({
        particleCount: 80,
        spread: 130,
        origin: { x: 0.8, y: 0.55 },
        colors: palette,
      });
    }, 250);
    const t2 = setTimeout(() => setPhase("out"), durationMs);
    const t3 = setTimeout(() => {
      setPhase("gone");
      onDismissed?.();
    }, durationMs + 400);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, [show, durationMs, onDismissed]);

  if (!show || phase === "gone") return null;

  const dismiss = () => {
    setPhase("out");
    setTimeout(() => {
      setPhase("gone");
      onDismissed?.();
    }, 400);
  };

  return (
    <div
      ref={containerRef}
      onClick={dismiss}
      onKeyDown={(e) => {
        if (e.key === "Escape" || e.key === "Enter") dismiss();
      }}
      role="button"
      tabIndex={0}
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/30 backdrop-blur-sm cursor-pointer"
      style={{
        animation:
          phase === "out"
            ? "celebFade 0.4s ease-out forwards"
            : "celebFadeIn 0.3s ease-out both",
      }}
    >
      <div
        className="max-w-md w-[90%] rounded-xl bg-surface border border-border shadow-[var(--card-shadow)] px-8 py-9 text-center"
        style={{
          animation: "celebPop 0.6s cubic-bezier(0.34,1.56,0.64,1) both",
        }}
      >
        <h2 className="text-3xl font-black tracking-tight bg-gradient-to-r from-primary to-foreground bg-clip-text text-transparent mb-2 leading-tight">
          {title}
        </h2>
        {subtitle && (
          <p className="text-sm text-muted-foreground leading-relaxed">
            {subtitle}
          </p>
        )}
      </div>

      <style jsx>{`
        @keyframes celebFadeIn {
          from { opacity: 0; }
          to   { opacity: 1; }
        }
        @keyframes celebFade {
          from { opacity: 1; }
          to   { opacity: 0; }
        }
        @keyframes celebPop {
          0%   { transform: scale(0.85) translateY(8px); opacity: 0; }
          60%  { transform: scale(1.02) translateY(0);   opacity: 1; }
          100% { transform: scale(1)    translateY(0);   opacity: 1; }
        }
      `}</style>
    </div>
  );
}
