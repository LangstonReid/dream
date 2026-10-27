"use client";

/**
 * The Dream harp: the welcome page's picture of the room.
 *
 * A chord diagram. 144 invented asks and offers sit around the left of a ring,
 * the 17 categories sit on the right, and every item is strung to the one or
 * two categories it belongs to. At rest it reads as a dense map of what a room
 * like this holds; run a cursor through it and the strings pluck like a harp.
 *
 * Ported from the brief's reference build. The geometry and physics constants
 * are the reference's own and should only move with a written reason. Three
 * things differ on purpose, all asked for by the brief:
 *   - colours come from the app's theme tokens, read at runtime, so the harp
 *     follows light and dark and never hard-codes a theme colour;
 *   - the tooltip is clamped inside the stage and flips below the cursor near
 *     the top edge;
 *   - truncated rim text is measured once per resize rather than every frame.
 *
 * Everything that moves happens inside one requestAnimationFrame loop, and a
 * pluck is applied inside the pointer handler itself, so a crossing lands on
 * the very next frame. Nothing in the input path is smoothed or throttled.
 */

import { useEffect, useImperativeHandle, useRef, useState } from "react";

import { track } from "@/lib/onboarding/analytics";
import {
  HARP_CATEGORIES,
  HARP_DARK_LIFT,
  HARP_ITEMS,
  type HarpKind,
  harpIndexOf,
} from "@/lib/onboarding/harp";
import { HARP_STRINGS } from "@/lib/onboarding/strings";

// ─── Tuning (from the reference; see the brief, sections 2 and 6) ─────────────

/** Ring radius as a fraction of the square's side. Never past 0.36. */
const RING = 0.335;
/** The category sector: about 112 degrees, centred on 3 o'clock. */
const CAT_SPAN = Math.PI * 0.62;
/** Keeps phrases and category labels from ever touching. */
const SECTOR_GAP = 0.1;
const BEND = 0.55;
const DAMPING = 0.045;
const MAX_SPEED = 60;
const CLICK_PLUCK = 9;
const STRUM_STAGGER_MS = 18;
const AMBIENT_EVERY_MS = 1500;
const AMBIENT_AFTER_MS = 2200;
const AMBIENT_PLUCK = 4;
/** Rest opacity of a string, light and dark. */
const STRING_ALPHA = { light: 0.42, dark: 0.55 };

const CAT_INDEX = new Map(HARP_CATEGORIES.map((c, i) => [c.key, i]));
const P0 = CAT_SPAN / 2 + SECTOR_GAP;
const P1 = Math.PI * 2 - CAT_SPAN / 2 - SECTOR_GAP;
const itemAngle = (i: number) =>
  P0 + ((P1 - P0) * (i + 0.5)) / HARP_ITEMS.length;
const catAngle = (i: number) =>
  -CAT_SPAN / 2 + (CAT_SPAN * (i + 0.5)) / HARP_CATEGORIES.length;

const DREAM_COUNT = HARP_ITEMS.filter((i) => i.kind === "dream").length;
const GIVE_COUNT = HARP_ITEMS.length - DREAM_COUNT;
const STRING_COUNT = HARP_ITEMS.reduce((n, i) => n + i.cats.length, 0);

// ─── Colour ───────────────────────────────────────────────────────────────────

type Rgb = [number, number, number];

interface Palette {
  ink: Rgb;
  rim: Rgb;
  dream: Rgb;
  give: Rgb;
  /** Text-safe versions for the tooltip label, which must clear 4.5:1. */
  dreamText: Rgb;
  giveText: Rgb;
  surface: Rgb;
  dark: boolean;
}

const rgba = ([r, g, b]: Rgb, a: number) => `rgba(${r},${g},${b},${a})`;

function hexRgb(hex: string): Rgb {
  const n = Number.parseInt(hex.slice(1), 16);
  return [n >> 16, (n >> 8) & 255, n & 255];
}

function luminance([r, g, b]: Rgb): number {
  const lin = (v: number) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

function contrast(a: Rgb, b: Rgb): number {
  const [x, y] = [luminance(a), luminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

/** Steps a colour toward the ink until it reads as text on the surface. */
function readable(colour: Rgb, surface: Rgb, ink: Rgb): Rgb {
  let out = colour;
  for (let t = 0; t <= 1 && contrast(out, surface) < 4.5; t += 0.05) {
    out = colour.map((v, i) => Math.round(v + (ink[i] - v) * t)) as Rgb;
  }
  return out;
}

/**
 * Resolves app tokens to RGB. Tokens can be hex, rgba, or color-mix(), so the
 * browser resolves them and a 1px canvas reports the result. Each one is
 * painted over the page background first, so a translucent token (the dark
 * theme's borders are 10 to 20 percent white) comes out as the colour it
 * actually shows as, not at full strength.
 */
function readPalette(root: HTMLElement): Palette {
  const probe = document.createElement("span");
  root.appendChild(probe);
  const px = document.createElement("canvas").getContext("2d", {
    willReadFrequently: true,
  });
  let ground = "rgb(252,248,243)";
  const read = (token: string, fallback: Rgb): Rgb => {
    probe.style.color = `var(${token})`;
    const value = getComputedStyle(probe).color;
    if (!px) return fallback;
    px.fillStyle = ground;
    px.fillRect(0, 0, 1, 1);
    px.fillStyle = `rgb(${fallback.join(",")})`;
    px.fillStyle = value;
    px.fillRect(0, 0, 1, 1);
    const [r, g, b] = px.getImageData(0, 0, 1, 1).data;
    return [r, g, b];
  };
  ground = `rgb(${read("--bg", [252, 248, 243]).join(",")})`;
  const ink = read("--text", [22, 24, 36]);
  const surface = read("--white2", [255, 255, 255]);
  const dream = read("--role-catcher-fg", [84, 85, 165]);
  const give = read("--role-maker-fg", [13, 160, 143]);
  const palette: Palette = {
    ink,
    rim: read("--border-strong", [220, 212, 198]),
    dream,
    give,
    dreamText: readable(dream, surface, ink),
    giveText: readable(read("--map-give-fg", give), surface, ink),
    surface,
    // Dark can be set on <html> (next-themes) or on a scope around the harp
    // (Dream's own pages follow the device), so ask the nearest ancestor.
    dark: Boolean(
      root.closest(".dark, .theme-light")?.classList.contains("dark"),
    ),
  };
  probe.remove();
  return palette;
}

const catHue = (i: number, dark: boolean): Rgb => {
  const hue = HARP_CATEGORIES[i].hue;
  return hexRgb(dark ? (HARP_DARK_LIFT[hue] ?? hue) : hue);
};

// ─── Geometry ─────────────────────────────────────────────────────────────────

interface HarpString {
  item: number;
  cat: number;
  /** Displacement along the chord normal, and its velocity. */
  d: number;
  v: number;
  /** Stiffness: long strings ring low and slow, short ones snap back. */
  k: number;
  /** 13 sampled points of the drawn curve, for hit testing the next move. */
  poly: Float32Array;
}

type Hover = { type: "item" | "cat"; idx: number } | null;

function segmentsCross(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  cx: number,
  cy: number,
  dx: number,
  dy: number,
): boolean {
  const den = (bx - ax) * (dy - cy) - (by - ay) * (dx - cx);
  if (Math.abs(den) < 1e-6) return false;
  const t = ((cx - ax) * (dy - cy) - (cy - ay) * (dx - cx)) / den;
  const u = ((cx - ax) * (by - ay) - (cy - ay) * (bx - ax)) / den;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1;
}

// ─── Component ────────────────────────────────────────────────────────────────

export interface HarpHandle {
  /** Sends the visit's pluck count and engaged time. Called on Join. */
  flush: () => void;
}

export function Harp({
  eventId,
  ref,
  decorative = false,
  highlight = null,
}: {
  /** Without one (the sign-in page) the harp sends no analytics. */
  eventId?: string;
  ref?: React.Ref<HarpHandle>;
  /** Hidden from assistive tech where the page's form is the content. */
  decorative?: boolean;
  /**
   * Item keys to hold at full colour while everything else drops back, for a
   * caller that is telling a story with the ring (the landing page picks a
   * dream and its give). Setting it plucks those strings and pauses the
   * ambient pluck; clearing it returns the ring to rest.
   */
  highlight?: string[] | null;
}): React.ReactElement {
  const rootRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const tipRef = useRef<HTMLDivElement>(null);
  const statsRef = useRef({
    plucked: 0,
    engagedMs: 0,
    enteredAt: 0,
    sent: false,
  });
  const [touch, setTouch] = useState(false);
  /** Read by the frame loop; never a re-render. */
  const focusRef = useRef<number[] | null>(null);
  /** Set by the loop so a highlight can ring the strings it names. */
  const strumRef = useRef<((items: number[]) => void) | null>(null);

  useEffect(() => {
    const items = (highlight ?? [])
      .map((key) => harpIndexOf(key))
      .filter((i) => i >= 0);
    focusRef.current = items.length ? items : null;
    if (items.length) strumRef.current?.(items);
  }, [highlight]);

  useImperativeHandle(ref, () => ({
    flush() {
      const s = statsRef.current;
      if (s.sent || !eventId) return;
      s.sent = true;
      const engaged =
        s.engagedMs + (s.enteredAt ? performance.now() - s.enteredAt : 0);
      track("welcome.harp.plucked", eventId, { strings: s.plucked });
      track("welcome.harp.seconds_engaged", eventId, {
        seconds: Math.round(engaged / 1000),
      });
    },
  }));

  useEffect(() => {
    setTouch(window.matchMedia("(pointer: coarse)").matches);
  }, []);

  useEffect(() => {
    const root = rootRef.current;
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    const tip = tipRef.current;
    const ctx = canvas?.getContext("2d");
    if (!root || !stage || !canvas || !tip || !ctx) return;

    const stats = statsRef.current;
    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    let reduce = motionQuery.matches;
    let palette = readPalette(root);
    let font = getComputedStyle(root).fontFamily;

    let W = 0;
    let S = 0;
    let cx = 0;
    let cy = 0;
    let R = 0;
    let rimSize = 0;
    let catSize = 0;
    /** Rim text, pre-truncated to 0.155 S for the current size and font. */
    let rimText: string[] = [];
    let labelBoxes: {
      idx: number;
      x: number;
      y: number;
      w: number;
      h: number;
    }[] = [];

    const strings: HarpString[] = [];
    HARP_ITEMS.forEach((item, i) => {
      for (const key of item.cats) {
        const cat = CAT_INDEX.get(key);
        if (cat === undefined) continue;
        strings.push({
          item: i,
          cat,
          d: 0,
          v: 0,
          k: 0,
          poly: new Float32Array(26),
        });
      }
    });

    const pt = (a: number, r: number): [number, number] => [
      cx + Math.cos(a) * r,
      cy + Math.sin(a) * r,
    ];

    /** Distance from the centre to the square's edge along an angle. */
    const toEdge = (a: number) =>
      S / 2 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)));

    /**
     * Truncates each phrase to 0.155 S, and further where its angle points at
     * the square's edge: the reference let those run off the canvas, which
     * cut the rim to a flat edge on the left, top and bottom. Diagonals keep
     * the full length. The tooltip always has the whole sentence.
     */
    function measureRim(): void {
      if (!ctx) return;
      ctx.font = `400 ${rimSize}px ${font}`;
      rimText = HARP_ITEMS.map(({ text }, i) => {
        const max = Math.min(S * 0.155, toEdge(itemAngle(i)) - (R + 27) - 2);
        let t = text;
        while (ctx.measureText(t).width > max && t.length > 8) {
          t = `${t.slice(0, -2).trimEnd()}…`;
        }
        return t;
      });
    }

    /**
     * Category labels have a 9px floor, so on a small square they can outgrow
     * it. When one would clip, the labels step down toward 7px first, and the
     * ring gives up radius only if that is still not enough. At the sizes the
     * brief tunes for, neither happens and the reference geometry stands.
     */
    function fitLabels(): void {
      if (!ctx) return;
      const ringFor = (size: number) => {
        ctx.font = `600 ${size}px ${font}`;
        ctx.letterSpacing = "0.12em";
        let r = S * RING;
        HARP_CATEGORIES.forEach((cat, i) => {
          const w = ctx.measureText(cat.label.toUpperCase()).width;
          r = Math.min(r, toEdge(catAngle(i)) - 3 - 22 - w);
        });
        ctx.letterSpacing = "0px";
        return r;
      };
      catSize = Math.max(9, S * 0.0155);
      R = ringFor(catSize);
      while (R < S * RING && catSize > 7) {
        catSize = Math.max(7, catSize - 0.25);
        R = ringFor(catSize);
      }
      // On a stage too narrow for the labels at their floor, the fit above
      // can ask for a ring smaller than nothing. Keep a real circle and let
      // the longest labels run to the edge instead.
      R = Math.max(S * 0.2, R);
    }

    function resize(): void {
      if (!stage || !canvas || !ctx) return;
      const rect = stage.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = rect.width;
      S = Math.min(rect.width, rect.height);
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cx = rect.width / 2;
      cy = rect.height / 2;
      rimSize = Math.max(6.2, S * 0.0092);
      fitLabels();
      for (const s of strings) {
        const [ax, ay] = pt(itemAngle(s.item), R);
        const [bx, by] = pt(catAngle(s.cat), R);
        const len = Math.hypot(bx - ax, by - ay);
        s.k = 0.01 + 0.022 * (1 - len / (2 * R));
      }
      measureRim();
    }

    const refreshTheme = () => {
      palette = readPalette(root);
      font = getComputedStyle(root).fontFamily;
      // A new font can move the label fit, and with it the ring and every
      // string's stiffness, so this is a full resize, not just a re-measure.
      resize();
    };

    const ro = new ResizeObserver(resize);
    ro.observe(stage);
    resize();
    // Fonts arriving late change every rim width.
    void document.fonts?.ready.then(refreshTheme);
    // Watch every ancestor, not just <html>: a theme scope or an organizer's
    // white label can change colours on any element above the harp, and a
    // parent's effect can apply its class after this one has already read.
    const mo = new MutationObserver(refreshTheme);
    for (let el: HTMLElement | null = root; el; el = el.parentElement) {
      mo.observe(el, {
        attributes: true,
        attributeFilter: ["class", "style", "data-theme"],
      });
    }
    const onMotion = () => {
      reduce = motionQuery.matches;
      if (reduce) {
        for (const s of strings) {
          s.d = 0;
          s.v = 0;
        }
      }
    };
    motionQuery.addEventListener("change", onMotion);

    // ─── Interaction ────────────────────────────────────────────────────────

    let px: number | null = null;
    let py: number | null = null;
    let lastMove = 0;
    let hover: Hover = null;
    const hovered = new Set<string>();

    const toCanvas = (e: {
      clientX: number;
      clientY: number;
    }): [number, number] => {
      const r = canvas.getBoundingClientRect();
      return [e.clientX - r.left, e.clientY - r.top];
    };

    function pluck(s: HarpString, amount: number): void {
      if (reduce) return;
      s.v += amount;
    }

    /**
     * Ring every string of the named items, one after another, so a
     * highlight arrives as a chord rather than a hard cut.
     */
    strumRef.current = (items: number[]) => {
      if (reduce) return;
      let n = 0;
      for (const s of strings) {
        if (!items.includes(s.item)) continue;
        const at = n * STRUM_STAGGER_MS;
        n += 1;
        window.setTimeout(() => pluck(s, CLICK_PLUCK), at);
      }
    };

    function pluckAlong(x0: number, y0: number, x1: number, y1: number): void {
      if (reduce) return;
      const speed = Math.min(Math.hypot(x1 - x0, y1 - y0), MAX_SPEED);
      const strength = 2 + speed * 0.22;
      for (const s of strings) {
        const p = s.poly;
        for (let i = 0; i < 24; i += 2) {
          if (
            segmentsCross(p[i], p[i + 1], p[i + 2], p[i + 3], x0, y0, x1, y1)
          ) {
            // Which side the cursor leaves on decides which way it swings.
            const side =
              Math.sign(
                (p[i + 2] - p[i]) * (y1 - p[i + 1]) -
                  (p[i + 3] - p[i + 1]) * (x1 - p[i]),
              ) || 1;
            s.v += side * strength * (s.d * side > 0 ? 0.6 : 1);
            stats.plucked += 1;
            break;
          }
        }
      }
    }

    function hitTest(x: number, y: number): Hover {
      for (const b of labelBoxes) {
        if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
          return { type: "cat", idx: b.idx };
        }
      }
      const dx = x - cx;
      const dy = y - cy;
      const r = Math.hypot(dx, dy);
      if (r > R + 4 && r < R + S * 0.16) {
        let a = Math.atan2(dy, dx);
        if (a < 0) a += Math.PI * 2;
        if (a > P0 && a < P1) {
          const i = Math.floor(((a - P0) / (P1 - P0)) * HARP_ITEMS.length);
          return {
            type: "item",
            idx: Math.min(HARP_ITEMS.length - 1, Math.max(0, i)),
          };
        }
      }
      return null;
    }

    function setTip(label: string, colour: Rgb, body: string): void {
      if (!tip) return;
      const small = document.createElement("small");
      small.textContent = label;
      small.style.color = rgba(colour, 1);
      tip.replaceChildren(small, document.createTextNode(body));
    }

    /**
     * Centred above the pointer with a clear gap, kept 8px inside the stage,
     * and flipped below the pointer when there is no room above.
     */
    function placeTip(x: number, y: number): void {
      if (!tip) return;
      const w = tip.offsetWidth;
      const h = tip.offsetHeight;
      const inset = 8;
      let top = y - h * 1.3;
      if (top < inset) top = y + h * 0.3;
      top = Math.min(top, stage ? stage.clientHeight - h - inset : top);
      const left = Math.min(Math.max(x - w / 2, inset), W - w - inset);
      tip.style.transform = `translate(${Math.round(left)}px, ${Math.round(top)}px)`;
    }

    function updateHover(x: number, y: number): void {
      if (!tip || !canvas) return;
      const next = hitTest(x, y);
      const changed = next?.type !== hover?.type || next?.idx !== hover?.idx;
      hover = next;
      if (!hover) {
        tip.dataset.on = "false";
        canvas.style.cursor = "crosshair";
        return;
      }
      if (changed) {
        if (hover.type === "item") {
          const item = HARP_ITEMS[hover.idx];
          const kind =
            item.kind === "dream"
              ? HARP_STRINGS.tipDream
              : HARP_STRINGS.tipGive;
          const cats = item.cats
            .map((k) => HARP_CATEGORIES[CAT_INDEX.get(k) ?? 0].label)
            .join(", ");
          setTip(
            `${kind} · ${cats}`,
            item.kind === "dream" ? palette.dreamText : palette.giveText,
            item.text,
          );
          if (eventId && !hovered.has(item.key)) {
            hovered.add(item.key);
            track("welcome.harp.phrase_hovered", eventId, {
              item_key: item.key,
            });
          }
        } else {
          const n = strings.filter((s) => s.cat === hover?.idx).length;
          setTip(
            HARP_CATEGORIES[hover.idx].label,
            readable(
              catHue(hover.idx, palette.dark),
              palette.surface,
              palette.ink,
            ),
            HARP_STRINGS.tipCategory(n),
          );
        }
      }
      placeTip(x, y);
      tip.dataset.on = "true";
      canvas.style.cursor = "pointer";
    }

    const onMove = (e: PointerEvent) => {
      // Coalesced events keep a fast flick continuous rather than a few
      // scattered samples, so every string it crosses is plucked.
      const events = e.getCoalescedEvents?.() ?? [];
      for (const ev of events.length ? events : [e]) {
        const [x, y] = toCanvas(ev);
        if (px !== null && py !== null) pluckAlong(px, py, x, y);
        px = x;
        py = y;
      }
      lastMove = performance.now();
      if (px !== null && py !== null) updateHover(px, py);
    };

    const onEnter = () => {
      stats.enteredAt = performance.now();
    };

    const onLeave = () => {
      px = null;
      py = null;
      hover = null;
      if (tip) tip.dataset.on = "false";
      if (stats.enteredAt) {
        stats.engagedMs += performance.now() - stats.enteredAt;
        stats.enteredAt = 0;
      }
    };

    const onDown = (e: PointerEvent) => {
      const [x, y] = toCanvas(e);
      px = x;
      py = y;
      lastMove = performance.now();
      updateHover(x, y);
      if (hover?.type === "cat") {
        const idx = hover.idx;
        if (eventId)
          track("welcome.harp.category_clicked", eventId, {
            cat_key: HARP_CATEGORIES[idx].key,
          });
        // A strum: the category's strings in ring order, 18ms apart.
        let n = 0;
        for (const s of strings) {
          if (s.cat !== idx) continue;
          window.setTimeout(() => pluck(s, CLICK_PLUCK), n * STRUM_STAGGER_MS);
          n += 1;
          stats.plucked += 1;
        }
      } else if (hover?.type === "item") {
        for (const s of strings) {
          if (s.item === hover.idx) {
            pluck(s, CLICK_PLUCK);
            stats.plucked += 1;
          }
        }
      }
    };

    // Leaving the page counts as the end of the visit if Join never came.
    const onPageHide = () => {
      if (stats.sent || !eventId) return;
      onLeave();
      stats.sent = true;
      track("welcome.harp.seconds_engaged", eventId, {
        seconds: Math.round(stats.engagedMs / 1000),
      });
    };

    stage.addEventListener("pointermove", onMove);
    stage.addEventListener("pointerenter", onEnter);
    stage.addEventListener("pointerleave", onLeave);
    stage.addEventListener("pointerdown", onDown);
    window.addEventListener("pagehide", onPageHide);

    // ─── Frame ──────────────────────────────────────────────────────────────

    let raf = 0;
    let last = performance.now();
    let ambientT = 0;

    function frame(now: number): void {
      raf = requestAnimationFrame(frame);
      if (!ctx || R <= 0) return;
      const dt = Math.min(2, (now - last) / 16.67);
      last = now;
      ctx.clearRect(0, 0, W, W);

      // The room is never dead at rest: one string, now and then.
      const focus = focusRef.current;
      if (!reduce && !focus) {
        ambientT += dt * 16.67;
        if (ambientT > AMBIENT_EVERY_MS && now - lastMove > AMBIENT_AFTER_MS) {
          ambientT = 0;
          const s = strings[Math.floor(Math.random() * strings.length)];
          pluck(s, (Math.random() < 0.5 ? -1 : 1) * AMBIENT_PLUCK);
        }
      }

      // Ring, and the guide ring across the phrase arc only.
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.strokeStyle = rgba(palette.rim, 1);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy, R + 14, P0 - 0.02, P1 + 0.02);
      ctx.strokeStyle = rgba(palette.rim, 0.6);
      ctx.stroke();

      // Strings.
      const restAlpha = palette.dark ? STRING_ALPHA.dark : STRING_ALPHA.light;
      ctx.lineCap = "round";
      for (const s of strings) {
        if (!reduce) {
          s.v += (-s.k * s.d - DAMPING * s.v) * dt;
          s.d += s.v * dt;
          if (Math.abs(s.d) < 0.02 && Math.abs(s.v) < 0.02) {
            s.d = 0;
            s.v = 0;
          }
        }
        const [ax, ay] = pt(itemAngle(s.item), R);
        const [bx, by] = pt(catAngle(s.cat), R);
        const mx = (ax + bx) / 2;
        const my = (ay + by) / 2;
        let nx = -(by - ay);
        let ny = bx - ax;
        const nl = Math.hypot(nx, ny) || 1;
        nx /= nl;
        ny /= nl;
        // Bent toward the centre, then pushed along the normal by the spring.
        const qx = cx + (mx - cx) * (1 - BEND) + nx * s.d * 1.6;
        const qy = cy + (my - cy) * (1 - BEND) + ny * s.d * 1.6;
        for (let i = 0; i <= 12; i++) {
          const t = i / 12;
          const u = 1 - t;
          s.poly[i * 2] = u * u * ax + 2 * u * t * qx + t * t * bx;
          s.poly[i * 2 + 1] = u * u * ay + 2 * u * t * qy + t * t * by;
        }
        const energy = Math.min(1, (Math.abs(s.d) + Math.abs(s.v) * 2.5) / 9);
        let alpha = restAlpha + energy * (1 - restAlpha) * 0.9;
        let width = 0.75 + energy * 1.1;
        if (hover) {
          const on =
            hover.type === "cat" ? s.cat === hover.idx : s.item === hover.idx;
          alpha = on ? 0.95 : 0.06 + energy * 0.3;
          if (on) width = 1.4;
        } else if (focus) {
          const on = focus.includes(s.item);
          alpha = on ? 0.95 : 0.08;
          width = on ? 1.5 : 0.75;
        }
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.quadraticCurveTo(qx, qy, bx, by);
        ctx.strokeStyle = rgba(catHue(s.cat, palette.dark), alpha);
        ctx.lineWidth = width;
        ctx.stroke();
      }

      // Rim phrases: radial, always reading outward, never upside down.
      ctx.textBaseline = "middle";
      const regular = `400 ${rimSize}px ${font}`;
      ctx.font = regular;
      HARP_ITEMS.forEach((item, i) => {
        const a = itemAngle(i);
        const flip = Math.cos(a) < 0;
        const focused = !hover && focus !== null && focus.includes(i);
        const on = (hover?.type === "item" && hover.idx === i) || focused;
        const inCat =
          hover?.type === "cat" &&
          item.cats.includes(HARP_CATEGORIES[hover.idx].key);
        const dim =
          (hover !== null && !on && !inCat) ||
          (!hover && focus !== null && !focused);
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(a);
        ctx.translate(R + 20, 0);
        ctx.beginPath();
        ctx.arc(0, 0, on ? 2.4 : 1.6, 0, Math.PI * 2);
        ctx.fillStyle = rgba(kindColour(item.kind, palette), dim ? 0.25 : 1);
        ctx.fill();
        if (flip) {
          ctx.rotate(Math.PI);
          ctx.textAlign = "right";
          ctx.translate(-7, 0);
        } else {
          ctx.textAlign = "left";
          ctx.translate(7, 0);
        }
        ctx.fillStyle = rgba(palette.ink, on ? 1 : dim ? 0.22 : 0.68);
        if (on) ctx.font = `600 ${rimSize}px ${font}`;
        ctx.fillText(rimText[i] ?? item.text, 0, 0);
        if (on) ctx.font = regular;
        ctx.restore();
      });

      // Category labels and their anchor ticks.
      labelBoxes = [];
      ctx.font = `600 ${catSize}px ${font}`;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.letterSpacing = "0.12em";
      HARP_CATEGORIES.forEach((cat, i) => {
        const a = catAngle(i);
        const [x, y] = pt(a, R + 22);
        const on = hover?.type === "cat" && hover.idx === i;
        const inFocus =
          !hover &&
          focus !== null &&
          focus.some((f) => HARP_ITEMS[f]?.cats.includes(cat.key));
        const dim =
          (hover?.type === "cat" && !on) ||
          (!hover && focus !== null && !inFocus);
        const hue = catHue(i, palette.dark);
        const label = cat.label.toUpperCase();
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(a);
        ctx.fillStyle = rgba(hue, dim ? 0.3 : 1);
        ctx.fillText(label, 0, 0);
        const w = ctx.measureText(label).width + 6;
        ctx.restore();
        // Radial text, so a generous axis-aligned box around it.
        const ex = x + Math.cos(a) * w;
        const ey = y + Math.sin(a) * w;
        labelBoxes.push({
          idx: i,
          x: Math.min(x, ex) - 6,
          y: Math.min(y, ey) - catSize * 0.8,
          w: Math.abs(ex - x) + 12,
          h: Math.abs(ey - y) + catSize * 1.6,
        });
        const [tx, ty] = pt(a, R);
        ctx.beginPath();
        ctx.arc(tx, ty, on ? 4 : 2.6, 0, Math.PI * 2);
        ctx.fillStyle = rgba(hue, 1);
        ctx.fill();
      });
      ctx.letterSpacing = "0px";
    }

    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      mo.disconnect();
      motionQuery.removeEventListener("change", onMotion);
      stage.removeEventListener("pointermove", onMove);
      stage.removeEventListener("pointerenter", onEnter);
      stage.removeEventListener("pointerleave", onLeave);
      stage.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pagehide", onPageHide);
    };
  }, [eventId]);

  return (
    <div
      ref={rootRef}
      {...(decorative
        ? { "aria-hidden": true }
        : { role: "img", "aria-label": HARP_STRINGS.a11y })}
      className="flex w-full select-none flex-col gap-3.5"
    >
      <div ref={stageRef} className="relative aspect-square w-full touch-none">
        {/* No aria-hidden needed: the wrapper's role="img" already makes
            everything inside it presentational to assistive tech. */}
        <canvas
          ref={canvasRef}
          className="absolute inset-0 block h-full w-full cursor-crosshair"
        />
        <div
          ref={tipRef}
          aria-hidden="true"
          data-on="false"
          className="harp-tip pointer-events-none absolute top-0 left-0 max-w-[260px] border border-border bg-white2 px-3 py-2 text-[12.5px] leading-[1.35] text-foreground shadow-[0_8px_24px_rgba(22,24,36,0.08)]"
        />
      </div>

      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-text-faint">
        <span className="flex flex-wrap items-center gap-x-3.5 gap-y-1">
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-[var(--role-catcher-fg)]" />
            {HARP_STRINGS.legendDreams}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-[var(--role-maker-fg)]" />
            {HARP_STRINGS.legendGives}
          </span>
          <span>
            {HARP_STRINGS.count(DREAM_COUNT, GIVE_COUNT, STRING_COUNT)}
          </span>
        </span>
        <span className="text-[11.5px] font-normal normal-case tracking-normal">
          {touch ? HARP_STRINGS.hintTouch : HARP_STRINGS.hint}
        </span>
        <span className="w-full text-right text-[11px] font-normal normal-case tracking-normal">
          {HARP_STRINGS.note}
        </span>
      </div>
    </div>
  );
}

function kindColour(kind: HarpKind, palette: Palette): Rgb {
  return kind === "dream" ? palette.dream : palette.give;
}
