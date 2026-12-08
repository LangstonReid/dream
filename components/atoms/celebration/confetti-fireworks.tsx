"use client";

/**
 * A symmetrical, choreographed celebration.
 *
 * Wes Anderson, not a stadium: the composition is centered and mirrored, the
 * palette is the brand's own muted navy/teal/purple/mustard on cream, and the
 * cues arrive on a deliberate beat rather than all at once. Every burst has a
 * twin on the opposite side, and the fireworks pop in matched pairs working
 * inward toward the centre.
 *
 * Honours `prefers-reduced-motion` by rendering nothing at all.
 */

import confetti from "canvas-confetti";
import { useEffect, useRef } from "react";

import { celebrationPalette } from "@/lib/organizer/color";

/**
 * Every colour in the burst comes from the event's own two.
 *
 * This used to mix brand tokens with three hardcoded values (mustard, faded
 * red, cream), so an organizer whose palette clashed with them met them on the
 * highest-emotion screen in the flow with no way to change it. Now the palette
 * is derived: the two colours, a lighter step of each, and two neutrals.
 */
function readPalette(
  el: HTMLElement | null,
  primary?: string,
  secondary?: string,
): string[] {
  const styles = el ? getComputedStyle(el) : null;
  const token = (name: string, fallback: string) =>
    styles?.getPropertyValue(name).trim() || fallback;

  return celebrationPalette(
    primary ?? token("--primary", "#363c83"),
    secondary ?? token("--brand-teal", "#0da08f"),
  );
}

/** Mirrored pairs, worked inward: the Anderson symmetry. */
const FIREWORK_PAIRS = [
  { x: 0.16, y: 0.3 },
  { x: 0.3, y: 0.2 },
  { x: 0.42, y: 0.3 },
];

export function ConfettiFireworks({
  /** Set false to keep the scene still (used while testing layouts). */
  play = true,
  /** Overrides the tokens, so the setup preview can show unsaved colours. */
  primary,
  secondary,
  /**
   * Confines the canvas to its container instead of the viewport. The setup
   * preview needs the burst inside its phone frame, not across the modal.
   */
  scoped = false,
}: {
  play?: boolean;
  primary?: string;
  secondary?: string;
  scoped?: boolean;
}): React.ReactElement | null {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!play) return;
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    const host = hostRef.current;
    if (!host) return;

    const canvas = document.createElement("canvas");
    canvas.style.position = scoped ? "absolute" : "fixed";
    canvas.style.inset = "0";
    canvas.style.width = "100%";
    canvas.style.height = "100%";
    canvas.style.pointerEvents = "none";
    canvas.style.zIndex = "60";
    host.appendChild(canvas);

    // Main thread rather than a worker: the burst is short, and an
    // offscreen-transferred canvas cannot be inspected or cleanly reset.
    const fire = confetti.create(canvas, {
      resize: true,
      useWorker: false,
    });

    const colors = readPalette(host, primary, secondary);
    const timers: number[] = [];
    const at = (ms: number, fn: () => void) => {
      timers.push(window.setTimeout(fn, ms));
    };

    /** Two cannons, equal and opposite, angled in like a proscenium arch. */
    const curtain = (particleCount: number, spread: number) => {
      for (const side of [0, 1]) {
        fire({
          particleCount,
          spread,
          angle: side === 0 ? 58 : 122,
          origin: { x: side === 0 ? 0.02 : 0.98, y: 0.94 },
          startVelocity: 74,
          gravity: 0.78,
          decay: 0.935,
          scalar: 1.05,
          ticks: 250,
          colors,
          shapes: ["square"],
        });
      }
    };

    /**
     * A firework, and its mirror image across the centre line. Two stages: a
     * fast bright ring, then slower sparks that hang and fall behind it.
     */
    const fireworkPair = (x: number, y: number, scale = 1) => {
      for (const originX of [x, 1 - x]) {
        fire({
          particleCount: Math.round(38 * scale),
          spread: 360,
          startVelocity: 34,
          gravity: 0.42,
          decay: 0.89,
          scalar: 0.9,
          ticks: 165,
          origin: { x: originX, y },
          colors,
          shapes: ["circle"],
        });
        fire({
          particleCount: Math.round(22 * scale),
          spread: 360,
          startVelocity: 16,
          gravity: 0.3,
          decay: 0.93,
          scalar: 0.6,
          ticks: 200,
          origin: { x: originX, y },
          colors,
          shapes: ["circle"],
        });
      }
    };

    /** Dead centre, straight up. The shot the whole frame is built around. */
    const centrepiece = () => {
      fire({
        particleCount: 110,
        spread: 70,
        angle: 90,
        origin: { x: 0.5, y: 0.82 },
        startVelocity: 62,
        gravity: 0.8,
        decay: 0.93,
        scalar: 1.1,
        ticks: 260,
        colors,
        shapes: ["square", "circle"],
      });
    };

    // ── The sequence ────────────────────────────────────────────────────────
    // Curtain, centrepiece, then the pairs closing inward on a steady beat.
    curtain(70, 58);
    at(260, centrepiece);

    FIREWORK_PAIRS.forEach((pair, i) => {
      at(620 + i * 380, () => fireworkPair(pair.x, pair.y));
    });

    // A quieter reprise, so the scene resolves instead of stopping.
    at(2000, () => curtain(40, 72));
    at(2450, () => fireworkPair(0.5, 0.24, 1.4));

    // Slow drift of confetti settling through the frame.
    at(2700, () => {
      fire({
        particleCount: 44,
        spread: 130,
        angle: 90,
        origin: { x: 0.5, y: 0 },
        startVelocity: 0,
        gravity: 0.5,
        decay: 0.93,
        scalar: 0.85,
        ticks: 240,
        colors,
        shapes: ["square"],
      });
    });

    return () => {
      for (const t of timers) window.clearTimeout(t);
      fire.reset();
      canvas.remove();
    };
  }, [play, primary, secondary, scoped]);

  return (
    <div
      ref={hostRef}
      aria-hidden="true"
      className={scoped ? "pointer-events-none absolute inset-0" : undefined}
    />
  );
}
