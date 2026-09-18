"use client";

import { useEffect, useRef, useState } from "react";

import { HARP_CATEGORIES, HARP_ITEMS, HARP_PAIR } from "./harp-data";

/**
 * The Dream Harp. Sample dreams and gives around a ring, each strung to the
 * categories it belongs to. Strings are springs: drag through them and they
 * ring, click a category to strum it. Canvas 2D, coalesced pointer events,
 * no per-frame allocation. Decorative: `aria-hidden`, form content stays the
 * accessible content. Under reduced motion the strings are drawn at rest.
 * Spec: dream-harp-build-brief.md.
 */

interface HarpString {
  item: number;
  cat: number;
  d: number;
  v: number;
  poly: Float32Array;
  k: number;
  len: number;
}

type Hover = { type: "cat" | "item"; idx: number } | null;

const ITEMS = (() => {
  const items = HARP_ITEMS.map(
    (it) => [it[0], it[1], [...it[2]]] as [string, 0 | 1, number[]],
  );
  for (const it of items) {
    if (it[2].length === 1) it[2].push(HARP_PAIR[it[2][0] ?? 0] ?? 9);
  }
  let seed = 7;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    const a = items[i];
    const b = items[j];
    if (a && b) {
      items[i] = b;
      items[j] = a;
    }
  }
  return items;
})();

const CAT_SPAN = Math.PI * 0.62;
const catAngle = (i: number) =>
  -CAT_SPAN / 2 + (CAT_SPAN * (i + 0.5)) / HARP_CATEGORIES.length;
const P0 = CAT_SPAN / 2 + 0.1;
const P1 = Math.PI * 2 - CAT_SPAN / 2 - 0.1;
const itemAngle = (i: number) => P0 + ((P1 - P0) * (i + 0.5)) / ITEMS.length;

const hexA = (hex: string, a: number) => {
  const n = Number.parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
};

const THEME = {
  ink: "#1B1517",
  rim: "#C9BFB6",
  dream: "#6B3FA0",
  give: "#2A9D8F",
  stringAlpha: 0.42,
};

interface DreamHarpProps {
  className?: string;
  /** Show the dreams/gives legend under the ring. */
  legend?: boolean;
  /** Plucks a random string every ~1.5s when the cursor is away. */
  ambient?: boolean;
}

export function DreamHarp({
  className,
  legend = true,
  ambient = true,
}: DreamHarpProps): React.ReactElement {
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [tip, setTip] = useState<{
    x: number;
    y: number;
    label: string;
    color: string;
    body: string;
  } | null>(null);

  useEffect(() => {
    const wrap = stageRef.current;
    const cv = canvasRef.current;
    if (!wrap || !cv) return;
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    const canvas: HTMLCanvasElement = cv;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

    let W = 0;
    let H = 0;
    let cx = 0;
    let cy = 0;
    let R = 0;
    const pt = (a: number, r: number): [number, number] => [
      cx + Math.cos(a) * r,
      cy + Math.sin(a) * r,
    ];

    const strings: HarpString[] = [];
    ITEMS.forEach((it, i) => {
      for (const c of it[2]) {
        strings.push({
          item: i,
          cat: c,
          d: 0,
          v: 0,
          poly: new Float32Array(26),
          k: 0,
          len: 0,
        });
      }
    });

    function resize() {
      if (!wrap || !cv || !ctx) return;
      const r = wrap.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = r.width;
      H = r.height;
      cv.width = W * dpr;
      cv.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cx = W / 2;
      cy = H / 2;
      R = Math.min(W, H) * 0.318;
      for (const s of strings) {
        const [ax, ay] = pt(itemAngle(s.item), R);
        const [bx, by] = pt(catAngle(s.cat), R);
        s.len = Math.hypot(bx - ax, by - ay);
        s.k = 0.01 + 0.022 * (1 - s.len / (2 * R));
      }
    }
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);
    resize();

    let px: number | null = null;
    let py: number | null = null;
    let lastMove = 0;
    let hover: Hover = null;
    let labelBoxes: Array<{
      idx: number;
      x: number;
      y: number;
      w: number;
      h: number;
    }> = [];

    const inCanvas = (e: PointerEvent): [number, number] => {
      const r = cv.getBoundingClientRect();
      return [
        (e.clientX - r.left) * (W / r.width),
        (e.clientY - r.top) * (H / r.height),
      ];
    };
    const segHit = (
      ax: number,
      ay: number,
      bx: number,
      by: number,
      c1x: number,
      c1y: number,
      dx: number,
      dy: number,
    ) => {
      const d = (bx - ax) * (dy - c1y) - (by - ay) * (dx - c1x);
      if (Math.abs(d) < 1e-6) return false;
      const t = ((c1x - ax) * (dy - c1y) - (c1y - ay) * (dx - c1x)) / d;
      const u = ((c1x - ax) * (by - ay) - (c1y - ay) * (bx - ax)) / d;
      return t >= 0 && t <= 1 && u >= 0 && u <= 1;
    };
    const pluck = (s: HarpString, amt: number) => {
      if (!reduce) s.v += amt;
    };
    const pluckAlong = (x0: number, y0: number, x1: number, y1: number) => {
      if (reduce) return;
      const speed = Math.min(Math.hypot(x1 - x0, y1 - y0), 60);
      const strength = 2 + speed * 0.22;
      for (const s of strings) {
        const p = s.poly;
        for (let i = 0; i < 24; i += 2) {
          const ax = p[i] ?? 0;
          const ay = p[i + 1] ?? 0;
          const bx = p[i + 2] ?? 0;
          const by = p[i + 3] ?? 0;
          if (segHit(ax, ay, bx, by, x0, y0, x1, y1)) {
            const side =
              Math.sign((bx - ax) * (y1 - ay) - (by - ay) * (x1 - ax)) || 1;
            s.v += side * strength * (s.d * side > 0 ? 0.6 : 1);
            break;
          }
        }
      }
    };

    const catColor = (i: number) => HARP_CATEGORIES[i]?.[1] ?? THEME.ink;

    function updateHover(x: number, y: number) {
      hover = null;
      for (const b of labelBoxes) {
        if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
          hover = { type: "cat", idx: b.idx };
          break;
        }
      }
      if (!hover) {
        const dx = x - cx;
        const dy = y - cy;
        const r = Math.hypot(dx, dy);
        if (r > R + 4 && r < R + Math.min(W, H) * 0.16) {
          let a = Math.atan2(dy, dx);
          if (a < 0) a += Math.PI * 2;
          if (a > P0 && a < P1) {
            const i = Math.floor(((a - P0) / (P1 - P0)) * ITEMS.length);
            hover = {
              type: "item",
              idx: Math.min(ITEMS.length - 1, Math.max(0, i)),
            };
          }
        }
      }
      if (hover) {
        if (hover.type === "item") {
          const it = ITEMS[hover.idx];
          if (it) {
            setTip({
              x,
              y,
              color: it[1] === 0 ? THEME.dream : THEME.give,
              label: `${it[1] === 0 ? "Dream" : "Give"} · ${it[2]
                .map((c) => HARP_CATEGORIES[c]?.[0] ?? "")
                .join(", ")}`,
              body: it[0],
            });
          }
        } else {
          const idx = hover.idx;
          const n = strings.filter((s) => s.cat === idx).length;
          setTip({
            x,
            y,
            color: catColor(idx),
            label: HARP_CATEGORIES[idx]?.[0] ?? "",
            body: `${n} strings. Click to strum them.`,
          });
        }
        canvas.style.cursor = "pointer";
      } else {
        setTip(null);
        canvas.style.cursor = "crosshair";
      }
    }

    const onMove = (e: PointerEvent) => {
      const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
      for (const ev of evs) {
        const [x, y] = inCanvas(ev);
        if (px !== null && py !== null) pluckAlong(px, py, x, y);
        px = x;
        py = y;
      }
      lastMove = performance.now();
      if (px !== null && py !== null) updateHover(px, py);
    };
    const onLeave = () => {
      px = null;
      py = null;
      hover = null;
      setTip(null);
    };
    const onDown = (e: PointerEvent) => {
      const [x, y] = inCanvas(e);
      px = x;
      py = y;
      updateHover(x, y);
      if (hover?.type === "cat") {
        const idx = hover.idx;
        let i = 0;
        for (const s of strings) {
          if (s.cat === idx) {
            const delay = i++ * 18;
            window.setTimeout(() => pluck(s, 9), delay);
          }
        }
      }
      if (hover?.type === "item") {
        const idx = hover.idx;
        for (const s of strings) if (s.item === idx) pluck(s, 9);
      }
    };
    wrap.addEventListener("pointermove", onMove);
    wrap.addEventListener("pointerleave", onLeave);
    wrap.addEventListener("pointerdown", onDown);

    let last = performance.now();
    let ambientT = 0;
    let raf = 0;
    function frame(now: number) {
      if (!ctx) return;
      const dt = Math.min(2, (now - last) / 16.67);
      last = now;
      ctx.clearRect(0, 0, W, H);
      if (!reduce && ambient) {
        ambientT += dt * 16.67;
        if (ambientT > 1500 && now - lastMove > 2200) {
          ambientT = 0;
          const s = strings[Math.floor(Math.random() * strings.length)];
          if (s) pluck(s, (Math.random() < 0.5 ? -1 : 1) * 4);
        }
      }

      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.strokeStyle = THEME.rim;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy, R + 14, P0 - 0.02, P1 + 0.02);
      ctx.strokeStyle = hexA(THEME.rim, 0.6);
      ctx.stroke();

      ctx.lineCap = "round";
      for (const s of strings) {
        if (!reduce) {
          s.v += (-s.k * s.d - 0.045 * s.v) * dt;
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
        const bend = 0.55;
        const ccx0 = cx + (mx - cx) * (1 - bend);
        const ccy0 = cy + (my - cy) * (1 - bend);
        let nx = -(by - ay);
        let ny = bx - ax;
        const nl = Math.hypot(nx, ny) || 1;
        nx /= nl;
        ny /= nl;
        const ccx = ccx0 + nx * s.d * 1.6;
        const ccy = ccy0 + ny * s.d * 1.6;
        for (let i = 0; i <= 12; i++) {
          const t = i / 12;
          const u = 1 - t;
          s.poly[i * 2] = u * u * ax + 2 * u * t * ccx + t * t * bx;
          s.poly[i * 2 + 1] = u * u * ay + 2 * u * t * ccy + t * t * by;
        }
        const e = Math.min(1, (Math.abs(s.d) + Math.abs(s.v) * 2.5) / 9);
        let alpha = THEME.stringAlpha + e * (1 - THEME.stringAlpha) * 0.9;
        let width = 0.75 + e * 1.1;
        if (hover) {
          const on =
            hover.type === "cat" ? s.cat === hover.idx : s.item === hover.idx;
          alpha = on ? 0.95 : 0.06 + e * 0.3;
          width = on ? 1.4 : width;
        }
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.quadraticCurveTo(ccx, ccy, bx, by);
        ctx.strokeStyle = hexA(catColor(s.cat), alpha);
        ctx.lineWidth = width;
        ctx.stroke();
      }

      const fs = Math.max(6.2, Math.min(W, H) * 0.0092);
      const font = (w: number) =>
        `${w} ${fs}px var(--font-instrument), 'Instrument Sans', system-ui, sans-serif`;
      ctx.font = font(400);
      ctx.textBaseline = "middle";
      const maxLen = Math.min(W, H) * 0.15;
      ITEMS.forEach((it, i) => {
        const a = itemAngle(i);
        const flip = Math.cos(a) < 0;
        const on = hover?.type === "item" && hover.idx === i;
        const dim =
          hover && !on && !(hover.type === "cat" && it[2].includes(hover.idx));
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(a);
        ctx.translate(R + 20, 0);
        ctx.beginPath();
        ctx.arc(0, 0, on ? 2.4 : 1.6, 0, Math.PI * 2);
        ctx.fillStyle = hexA(
          it[1] === 0 ? THEME.dream : THEME.give,
          dim ? 0.25 : 1,
        );
        ctx.fill();
        if (flip) {
          ctx.rotate(Math.PI);
          ctx.textAlign = "right";
          ctx.translate(-7, 0);
        } else {
          ctx.textAlign = "left";
          ctx.translate(7, 0);
        }
        let t = it[0];
        while (ctx.measureText(t).width > maxLen && t.length > 8) {
          t = `${t.slice(0, -2).trimEnd()}…`;
        }
        ctx.fillStyle = hexA(THEME.ink, on ? 1 : dim ? 0.22 : 0.68);
        if (on) ctx.font = font(600);
        ctx.fillText(t, 0, 0);
        if (on) ctx.font = font(400);
        ctx.restore();
      });

      labelBoxes = [];
      const cf = Math.max(9, Math.min(W, H) * 0.0155);
      ctx.font = `600 ${cf}px var(--font-instrument), 'Instrument Sans', system-ui, sans-serif`;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      HARP_CATEGORIES.forEach((c, i) => {
        const a = catAngle(i);
        const [x, y] = pt(a, R + 22);
        const on = hover?.type === "cat" && hover.idx === i;
        const dim = hover && !on && hover.type === "cat";
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(a);
        ctx.fillStyle = hexA(catColor(i), dim ? 0.3 : 1);
        const label = c[0].toUpperCase();
        ctx.letterSpacing = "0.12em";
        ctx.fillText(label, 0, 0);
        const w = ctx.measureText(label).width + 6;
        ctx.restore();
        const ex = x + Math.cos(a) * w;
        const ey = y + Math.sin(a) * w;
        labelBoxes.push({
          idx: i,
          x: Math.min(x, ex) - 6,
          y: Math.min(y, ey) - cf * 0.8,
          w: Math.abs(ex - x) + 12,
          h: Math.abs(ey - y) + cf * 1.6,
        });
        const [tx, ty] = pt(a, R);
        ctx.beginPath();
        ctx.arc(tx, ty, on ? 4 : 2.6, 0, Math.PI * 2);
        ctx.fillStyle = catColor(i);
        ctx.fill();
      });

      raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      wrap.removeEventListener("pointermove", onMove);
      wrap.removeEventListener("pointerleave", onLeave);
      wrap.removeEventListener("pointerdown", onDown);
    };
  }, [ambient]);

  const dreams = ITEMS.filter((i) => i[1] === 0).length;
  const gives = ITEMS.length - dreams;

  return (
    <div
      className={["flex w-full flex-col gap-3 select-none", className]
        .filter(Boolean)
        .join(" ")}
      style={{ touchAction: "none" }}
      aria-hidden="true"
    >
      <div ref={stageRef} className="relative aspect-square w-full">
        <canvas
          ref={canvasRef}
          className="absolute inset-0 block h-full w-full"
        />
        {tip ? (
          <div
            className="pointer-events-none absolute z-10 max-w-[260px] border border-border bg-surface px-3 py-2 text-[12.5px] leading-[1.35] text-foreground shadow-[0_8px_24px_rgba(27,21,23,0.08)]"
            style={{
              left: tip.x,
              top: tip.y,
              transform: "translate(-50%, -130%)",
            }}
          >
            <small
              className="dream-label mb-0.5 block"
              style={{ color: tip.color }}
            >
              {tip.label}
            </small>
            {tip.body}
          </div>
        ) : null}
      </div>
      {legend ? (
        <div className="dream-label flex flex-wrap items-end justify-between gap-4">
          <span>
            <i
              className="mr-1.5 inline-block h-2 w-2 rounded-full align-middle"
              style={{ background: THEME.dream }}
            />
            Dreams{" "}
            <i
              className="ml-3 mr-1.5 inline-block h-2 w-2 rounded-full align-middle"
              style={{ background: THEME.give }}
            />
            Gives
            <span className="ml-3">
              {dreams} dreams · {gives} gives
            </span>
          </span>
          <span className="normal-case tracking-normal font-normal text-[11.5px]">
            Run your cursor through the strings.
          </span>
        </div>
      ) : null}
    </div>
  );
}
