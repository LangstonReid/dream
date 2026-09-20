"use client";

import { useEffect, useState } from "react";

import { fill } from "@/lib/copy/account";
import { home } from "@/lib/copy/home";

import { DreamButton, Wordmark } from "./primitives";

/**
 * The Dream handoff. The one moment the attendee crosses from the organizer's
 * world into Dream's. Four seconds, skippable at any time, plays once per
 * person (home_intro_seen_at). Reduced motion: a single static screen with
 * a Continue button.
 */
export function Handoff({
  eventName,
  organizerName,
  email,
  onDone,
}: {
  eventName: string;
  organizerName: string;
  email: string;
  onDone: () => void;
}): React.ReactElement {
  const [t, setT] = useState(0);
  const [reduce, setReduce] = useState(false);

  useEffect(() => {
    const r = matchMedia("(prefers-reduced-motion: reduce)").matches;
    setReduce(r);
    if (r) {
      setT(4);
      return;
    }
    const steps = [600, 1600, 2600, 3400, 4000];
    const timers = steps.map((ms, i) =>
      window.setTimeout(() => setT(i + 1), ms),
    );
    return () => {
      for (const id of timers) window.clearTimeout(id);
    };
  }, []);

  useEffect(() => {
    if (t >= 5 && !reduce) onDone();
  }, [t, reduce, onDone]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Enter" || e.key === "Escape" || e.key === " ") onDone();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onDone]);

  return (
    // A div, not a button: the overlay contains the real CTA button, and
    // nested buttons are invalid HTML (hydration error). Clicking anywhere
    // still skips; Escape and Enter are handled by the keydown listener.
    <div
      role="dialog"
      aria-modal="true"
      aria-label={home.handoff.line}
      onClick={onDone}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === "Escape" || e.key === " ") onDone();
      }}
      className="fixed inset-0 z-50 flex cursor-default flex-col items-center justify-center gap-8 bg-[color:var(--paper)] px-6 text-center"
      style={{ animation: reduce ? undefined : "dream-paper 600ms ease both" }}
    >
      <div className={t >= 1 || reduce ? "dream-rise" : "opacity-0"}>
        <Wordmark href="/home" size={44} />
        <p className="font-display mt-4 text-[28px] leading-[1.1] text-foreground">
          {home.handoff.line}
        </p>
      </div>
      <div
        className={[
          "dream-stub flex h-[128px] w-[220px] flex-col justify-between p-3 pl-5 text-left",
          t >= 2 || reduce ? "dream-settle" : "opacity-0",
        ].join(" ")}
      >
        <div>
          <p className="truncate text-[12px] font-semibold uppercase tracking-[0.12em] text-foreground">
            {eventName}
          </p>
          <p className="truncate text-[13px] text-text-faint">
            {organizerName}
          </p>
        </div>
        <p className="text-[11px] text-text-dim">Joined just now</p>
      </div>
      <p
        className={[
          "max-w-[420px] text-[15px] leading-[1.6] text-text-dim",
          t >= 3 || reduce ? "dream-rise" : "opacity-0",
        ].join(" ")}
      >
        {fill(home.handoff.body, { event: eventName, email })}
      </p>
      <div className={t >= 4 || reduce ? "dream-rise" : "opacity-0"}>
        <DreamButton type="button" onClick={onDone}>
          {home.handoff.cta} <span aria-hidden="true">→</span>
        </DreamButton>
      </div>
      <style>{`@keyframes dream-paper{from{clip-path:inset(0 round 40px);opacity:.6}to{clip-path:inset(0);opacity:1}}`}</style>
    </div>
  );
}
