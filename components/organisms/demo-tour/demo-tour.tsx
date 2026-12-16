"use client";

/**
 * The guided demo. Mounted by the organizer layout while the demo cookie is
 * set, and by the attendee demo layout. One state, kept in localStorage, is
 * shared by both, so a tour can start on one side and the guide remembers the
 * screens seen on either.
 *
 * Four pieces:
 *  - a welcome screen with two tours, organizer and member
 *  - step cards that point at an element marked with data-tour="…"
 *  - a guide button that lists the screens and checks off the ones seen
 *  - a closing card with the pilot offer
 *
 * Everything is fixed-position and rendered in place (no portal), so it sits
 * inside the brand scope of whichever layout mounts it.
 */

import { ArrowRight, Check, Compass, X } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

import {
  demoTour as copy,
  TOUR_SCREENS,
  TOURS,
  type TourId,
  type TourStep,
} from "@/lib/copy/demo-tour";
import { startDemoCookie } from "@/lib/demo/mode";

const KEY = "dream_demo_tour_v1";

interface TourState {
  welcomed: boolean;
  tour: TourId | null;
  step: number;
  seen: string[];
  closing: TourId | "open" | null;
}

const EMPTY: TourState = {
  welcomed: false,
  tour: null,
  step: 0,
  seen: [],
  closing: null,
};

function load(): TourState {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return EMPTY;
    return { ...EMPTY, ...(JSON.parse(raw) as Partial<TourState>) };
  } catch {
    return EMPTY;
  }
}

function save(state: TourState): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* Private mode or storage off: the tour still runs for this page. */
  }
}

const ALL_SCREENS = [...TOUR_SCREENS.organizer, ...TOUR_SCREENS.member];

function reducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

/** Go to a demo page. The organizer side needs the demo cookie first. */
function goTo(
  path: string,
  router: ReturnType<typeof useRouter>,
  pathname: string,
): void {
  if (path === pathname) return;
  if (path.startsWith("/dashboard") && !pathname.startsWith("/dashboard")) {
    document.cookie = startDemoCookie();
    window.location.assign(path);
    return;
  }
  router.push(path);
}

export function DemoTour(): React.ReactElement | null {
  const router = useRouter();
  const pathname = usePathname() ?? "";
  const [state, setState] = useState<TourState | null>(null);
  const [guideOpen, setGuideOpen] = useState(false);

  useEffect(() => setState(load()), []);

  const update = useCallback((next: (s: TourState) => TourState) => {
    setState((current) => {
      const value = next(current ?? EMPTY);
      save(value);
      return value;
    });
  }, []);

  // Check off a screen the moment it is visited, tour or not.
  useEffect(() => {
    if (!state) return;
    if (!ALL_SCREENS.some((s) => s.path === pathname)) return;
    if (state.seen.includes(pathname)) return;
    update((s) => ({ ...s, seen: [...s.seen, pathname] }));
  }, [pathname, state, update]);

  if (!state) return null;

  const steps = state.tour ? TOURS[state.tour] : [];
  const step: TourStep | null = state.tour ? (steps[state.step] ?? null) : null;
  const onStepPage = step !== null && step.path === pathname;

  const start = (tour: TourId) => {
    update((s) => ({ ...s, welcomed: true, tour, step: 0, closing: null }));
    setGuideOpen(false);
    goTo(TOURS[tour][0].path, router, pathname);
  };

  const move = (by: number) => {
    if (!state.tour) return;
    const next = state.step + by;
    if (next < 0) return;
    if (next >= steps.length) {
      const finished = state.tour;
      update((s) => ({ ...s, tour: null, step: 0, closing: finished }));
      return;
    }
    update((s) => ({ ...s, step: next }));
    goTo(steps[next].path, router, pathname);
  };

  const stop = () => update((s) => ({ ...s, tour: null, step: 0 }));

  return (
    <>
      {!state.welcomed ? (
        <Welcome
          onPick={start}
          onExplore={() => update((s) => ({ ...s, welcomed: true }))}
        />
      ) : null}

      {state.welcomed && step && onStepPage && state.tour ? (
        <StepCard
          key={`${state.tour}-${state.step}`}
          step={step}
          index={state.step}
          total={steps.length}
          tourLabel={copy.guide[state.tour]}
          onBack={() => move(-1)}
          onNext={() => move(1)}
          onClose={stop}
        />
      ) : null}

      {state.closing ? (
        <Closing
          finished={state.closing}
          onClose={() => update((s) => ({ ...s, closing: null }))}
          onOtherTour={(tour) => start(tour)}
        />
      ) : null}

      {state.welcomed ? (
        <Guide
          open={guideOpen}
          onToggle={() => setGuideOpen((o) => !o)}
          seen={state.seen}
          pathname={pathname}
          activeTour={state.tour}
          paused={step !== null && !onStepPage}
          onGo={(path) => {
            setGuideOpen(false);
            goTo(path, router, pathname);
          }}
          onStart={start}
          onResume={() => {
            setGuideOpen(false);
            if (step) goTo(step.path, router, pathname);
          }}
          onPilot={() => {
            setGuideOpen(false);
            update((s) => ({ ...s, closing: "open" }));
          }}
        />
      ) : null}
    </>
  );
}

/* ── Welcome ──────────────────────────────────────────────────────────── */

function Welcome({
  onPick,
  onExplore,
}: {
  onPick: (tour: TourId) => void;
  onExplore: () => void;
}): React.ReactElement {
  const first = useRef<HTMLButtonElement>(null);
  useEffect(() => first.current?.focus(), []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onExplore();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onExplore]);

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center overflow-y-auto bg-foreground/50 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="demo-welcome-title"
        className="demo-tour-rise w-full max-w-[760px] border border-border bg-surface p-6 text-foreground sm:p-10"
      >
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-primary">
          {copy.welcome.eyebrow}
        </p>
        <h2
          id="demo-welcome-title"
          className="mt-3 font-display text-[34px] leading-[1.08] text-heading sm:text-[44px]"
        >
          {copy.welcome.title}
        </h2>
        <p className="mt-4 max-w-[580px] text-[15px] leading-[1.6] text-text-dim">
          {copy.welcome.body}
        </p>
        <p className="mt-6 text-[13px] text-text-faint">{copy.welcome.pick}</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {(["organizer", "member"] as const).map((tour, i) => (
            <button
              key={tour}
              ref={i === 0 ? first : undefined}
              type="button"
              onClick={() => onPick(tour)}
              className="group flex flex-col items-start border border-border bg-background p-5 text-left transition-colors duration-200 hover:border-primary focus-visible:outline-2 focus-visible:outline-primary"
            >
              <span className="font-display text-[24px] leading-tight text-heading">
                {copy.welcome[tour].label}
              </span>
              <span className="mt-2 text-[14px] leading-[1.55] text-text-dim">
                {copy.welcome[tour].body}
              </span>
              <span className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-[13px] font-semibold text-primary-foreground transition-colors duration-200 group-hover:opacity-90">
                {copy.welcome[tour].cta}
                <ArrowRight size={14} aria-hidden="true" />
              </span>
            </button>
          ))}
        </div>
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onExplore}
            className="rounded-full px-3 py-1.5 text-[13px] font-medium text-text-dim underline underline-offset-4 hover:text-foreground"
          >
            {copy.welcome.explore}
          </button>
          <p className="text-[12px] text-text-faint">{copy.welcome.note}</p>
        </div>
      </div>
    </div>
  );
}

/* ── Step card ────────────────────────────────────────────────────────── */

interface Box {
  top: number;
  left: number;
  width: number;
  height: number;
}

const CARD_W = 360;
const GAP = 14;

/** Where the highlighted element is on screen, clipped to the viewport. */
function useAnchor(anchor: string): Box | null | "missing" {
  const [box, setBox] = useState<Box | null | "missing">(null);
  useEffect(() => {
    let frame = 0;
    let scrolled = false;
    const started = Date.now();
    const tick = () => {
      const el = document.querySelector<HTMLElement>(`[data-tour="${anchor}"]`);
      const rect = el?.getBoundingClientRect();
      if (!el || !rect || rect.width === 0 || rect.height === 0) {
        // Give the page a few seconds to load its data before giving up.
        setBox(Date.now() - started > 4000 ? "missing" : null);
      } else {
        if (!scrolled) {
          scrolled = true;
          const tall = rect.height > window.innerHeight * 0.55;
          el.scrollIntoView({
            block: tall ? "start" : "center",
            behavior: reducedMotion() ? "auto" : "smooth",
          });
        }
        const top = Math.max(8, rect.top);
        const bottom = Math.min(window.innerHeight - 8, rect.bottom);
        const next = {
          top: top - 6,
          left: rect.left - 6,
          width: rect.width + 12,
          height: Math.max(0, bottom - top) + 12,
        };
        setBox((prev) =>
          prev &&
          prev !== "missing" &&
          Math.abs(prev.top - next.top) < 0.5 &&
          Math.abs(prev.left - next.left) < 0.5 &&
          Math.abs(prev.width - next.width) < 0.5 &&
          Math.abs(prev.height - next.height) < 0.5
            ? prev
            : next,
        );
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [anchor]);
  return box;
}

function placeCard(
  box: Box | null,
  height: number,
): { top: number; left: number; width: number } {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const width = Math.min(CARD_W, vw - 32);
  const clampX = (x: number) => Math.min(Math.max(16, x), vw - width - 16);
  const clampY = (y: number) => Math.min(Math.max(16, y), vh - height - 16);
  if (!box || vw < 640) {
    // Small screens and missing anchors: a sheet along the bottom.
    return { top: vh - height - 96, left: (vw - width) / 2, width };
  }
  const below = box.top + box.height + GAP;
  if (below + height < vh - 16)
    return { top: below, left: clampX(box.left), width };
  const above = box.top - GAP - height;
  if (above > 16) return { top: above, left: clampX(box.left), width };
  const right = box.left + box.width + GAP;
  if (right + width < vw - 16)
    return { top: clampY(box.top + 24), left: right, width };
  const left = box.left - GAP - width;
  if (left > 16) return { top: clampY(box.top + 24), left, width };
  // The element fills the screen: sit inside its lower right corner.
  return {
    top: clampY(box.top + box.height - height - 24),
    left: clampX(box.left + box.width - width - 24),
    width,
  };
}

function StepCard({
  step,
  index,
  total,
  tourLabel,
  onBack,
  onNext,
  onClose,
}: {
  step: TourStep;
  index: number;
  total: number;
  tourLabel: string;
  onBack: () => void;
  onNext: () => void;
  onClose: () => void;
}): React.ReactElement | null {
  const anchor = useAnchor(step.anchor);
  const [height, setHeight] = useState(240);
  const last = index === total - 1;

  // A callback ref: the card mounts only once its anchor is found.
  const observer = useRef<ResizeObserver | null>(null);
  const card = useCallback((el: HTMLDivElement | null) => {
    observer.current?.disconnect();
    if (!el) return;
    setHeight(el.offsetHeight);
    observer.current = new ResizeObserver(() => setHeight(el.offsetHeight));
    observer.current.observe(el);
  }, []);
  useEffect(() => () => observer.current?.disconnect(), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") onNext();
      if (e.key === "ArrowLeft" && index > 0) onBack();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onBack, onClose, onNext, index]);

  if (anchor === null) return null;
  const box = anchor === "missing" ? null : anchor;
  const at = placeCard(box, height);

  return (
    <>
      {box ? (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed z-[80] outline outline-2 outline-primary motion-safe:transition-all motion-safe:duration-300 motion-safe:ease-out"
          style={{
            top: box.top,
            left: box.left,
            width: box.width,
            height: box.height,
            boxShadow: "0 0 0 9999px rgba(27, 21, 23, 0.28)",
          }}
        />
      ) : null}
      <div
        ref={card}
        role="dialog"
        aria-labelledby="demo-step-title"
        className="demo-tour-rise fixed z-[85] border border-border bg-surface p-5 text-foreground shadow-[0_18px_48px_rgba(27,21,23,0.18)] motion-safe:transition-[top,left] motion-safe:duration-300 motion-safe:ease-out"
        style={{ top: at.top, left: at.left, width: at.width }}
      >
        <div className="flex items-start justify-between gap-3">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-primary">
            {tourLabel} · {copy.step.of(index + 1, total)}
          </p>
          <button
            type="button"
            onClick={onClose}
            aria-label={copy.step.close}
            className="-mr-1 -mt-1 inline-flex h-7 w-7 items-center justify-center rounded-full text-text-faint hover:bg-hover hover:text-foreground"
          >
            <X size={15} aria-hidden="true" />
          </button>
        </div>
        <h3
          id="demo-step-title"
          className="mt-2 font-display text-[22px] leading-[1.15] text-heading"
        >
          {step.title}
        </h3>
        <p className="mt-2 text-[14px] leading-[1.55] text-text-dim">
          {step.body}
        </p>
        <div className="mt-4 flex items-center justify-between gap-3">
          <div className="flex gap-1" aria-hidden="true">
            {Array.from({ length: total }, (_, i) => (
              <span
                // biome-ignore lint/suspicious/noArrayIndexKey: fixed-length progress dots
                key={i}
                className={`h-1.5 w-1.5 rounded-full ${i <= index ? "bg-primary" : "bg-border"}`}
              />
            ))}
          </div>
          <div className="flex gap-2">
            {index > 0 ? (
              <button
                type="button"
                onClick={onBack}
                className="rounded-full border border-border px-4 py-1.5 text-[13px] font-medium text-foreground hover:bg-hover"
              >
                {copy.step.back}
              </button>
            ) : null}
            <button
              type="button"
              onClick={onNext}
              className="rounded-full bg-primary px-4 py-1.5 text-[13px] font-semibold text-primary-foreground transition-colors duration-200 hover:opacity-90"
            >
              {last ? copy.step.finish : copy.step.next}
            </button>
          </div>
        </div>
      </div>
    </>
  );
}

/* ── Guide ────────────────────────────────────────────────────────────── */

function Guide({
  open,
  onToggle,
  seen,
  pathname,
  activeTour,
  paused,
  onGo,
  onStart,
  onResume,
  onPilot,
}: {
  open: boolean;
  onToggle: () => void;
  seen: string[];
  pathname: string;
  activeTour: TourId | null;
  paused: boolean;
  onGo: (path: string) => void;
  onStart: (tour: TourId) => void;
  onResume: () => void;
  onPilot: () => void;
}): React.ReactElement {
  const done = ALL_SCREENS.filter((s) => seen.includes(s.path)).length;
  return (
    <div className="fixed bottom-24 right-4 z-[70] flex flex-col items-end gap-2 lg:bottom-6 lg:right-6">
      {open ? (
        <div
          role="dialog"
          aria-label={copy.guide.title}
          className="demo-tour-rise w-[300px] max-w-[calc(100vw-32px)] border border-border bg-surface p-4 text-foreground shadow-[0_18px_48px_rgba(27,21,23,0.18)]"
        >
          <div className="flex items-center justify-between">
            <p className="font-display text-[20px] text-heading">
              {copy.guide.title}
            </p>
            <button
              type="button"
              onClick={onToggle}
              aria-label={copy.guide.close}
              className="inline-flex h-7 w-7 items-center justify-center rounded-full text-text-faint hover:bg-hover hover:text-foreground"
            >
              <X size={15} aria-hidden="true" />
            </button>
          </div>
          {(["organizer", "member"] as const).map((tour) => (
            <div key={tour} className="mt-3 border-t border-border pt-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-text-faint">
                  {copy.guide[tour]}
                </p>
                <button
                  type="button"
                  onClick={() =>
                    activeTour === tour && paused ? onResume() : onStart(tour)
                  }
                  className="rounded-full px-2.5 py-1 text-[12px] font-semibold text-primary hover:bg-primary-tint"
                >
                  {activeTour === tour && paused
                    ? copy.guide.resume
                    : copy.guide.restart}
                </button>
              </div>
              <ul className="mt-1.5 space-y-0.5">
                {TOUR_SCREENS[tour].map((screen) => {
                  const isSeen = seen.includes(screen.path);
                  const here = screen.path === pathname;
                  return (
                    <li key={screen.path}>
                      <button
                        type="button"
                        onClick={() => onGo(screen.path)}
                        aria-current={here ? "page" : undefined}
                        className={`flex w-full items-center gap-2.5 rounded-full px-2 py-1.5 text-left text-[13px] hover:bg-hover ${here ? "font-semibold text-foreground" : "text-text-dim"}`}
                      >
                        <span
                          className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${isSeen ? "border-primary bg-primary text-primary-foreground" : "border-border-strong"}`}
                        >
                          {isSeen ? <Check size={10} strokeWidth={3} /> : null}
                        </span>
                        {screen.label}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
          <button
            type="button"
            onClick={onPilot}
            className="mt-4 w-full rounded-full bg-primary px-4 py-2 text-[13px] font-semibold text-primary-foreground transition-colors duration-200 hover:opacity-90"
          >
            {copy.guide.pilot}
          </button>
        </div>
      ) : null}
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="inline-flex items-center gap-2 rounded-full border border-border bg-surface py-2 pl-3 pr-4 text-[13px] font-semibold text-foreground shadow-[0_8px_24px_rgba(27,21,23,0.14)] hover:border-primary"
      >
        <Compass size={16} className="text-primary" aria-hidden="true" />
        {copy.guide.label}
        <span className="font-normal text-text-faint">
          {copy.guide.seen(done, ALL_SCREENS.length)}
        </span>
      </button>
    </div>
  );
}

/* ── Closing card ─────────────────────────────────────────────────────── */

function Closing({
  finished,
  onClose,
  onOtherTour,
}: {
  finished: TourId | "open";
  onClose: () => void;
  onOtherTour: (tour: TourId) => void;
}): React.ReactElement {
  const [copied, setCopied] = useState(false);
  const cta = useRef<HTMLAnchorElement>(null);
  useEffect(() => cta.current?.focus(), []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const other: TourId | null =
    finished === "organizer"
      ? "member"
      : finished === "member"
        ? "organizer"
        : null;

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* Clipboard blocked: nothing to do. */
    }
  };

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center overflow-y-auto bg-foreground/50 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="demo-closing-title"
        className="demo-tour-rise relative w-full max-w-[640px] border border-border bg-surface p-6 text-foreground sm:p-10"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label={copy.step.close}
          className="absolute right-4 top-4 inline-flex h-8 w-8 items-center justify-center rounded-full text-text-faint hover:bg-hover hover:text-foreground"
        >
          <X size={16} aria-hidden="true" />
        </button>
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-primary">
          {copy.closing.eyebrow}
        </p>
        <h2
          id="demo-closing-title"
          className="mt-3 font-display text-[32px] leading-[1.08] text-heading sm:text-[40px]"
        >
          {copy.closing.title}
        </h2>
        <p className="mt-3 text-[15px] leading-[1.6] text-text-dim">
          {copy.closing.body}
        </p>
        <dl className="mt-6 grid grid-cols-3 border-y border-border">
          {copy.closing.stats.map((stat, i) => (
            <div
              key={stat.label}
              className={`py-4 ${i > 0 ? "border-l border-border pl-4" : ""}`}
            >
              <dt className="sr-only">{stat.label}</dt>
              <dd className="font-display text-[28px] leading-none text-heading sm:text-[34px]">
                {stat.value}
              </dd>
              <dd className="mt-1.5 text-[12px] text-text-faint">
                {stat.label}
              </dd>
            </div>
          ))}
        </dl>
        <ul className="mt-6 space-y-2.5">
          {copy.closing.points.map((point) => (
            <li
              key={point}
              className="flex items-start gap-2.5 text-[14px] text-foreground"
            >
              <Check
                size={16}
                className="mt-0.5 shrink-0 text-primary"
                aria-hidden="true"
              />
              {point}
            </li>
          ))}
        </ul>
        <div className="mt-8 flex flex-wrap items-center gap-2">
          <a
            ref={cta}
            href={copy.closing.ctaHref}
            className="inline-flex items-center gap-1.5 rounded-full bg-primary px-5 py-2.5 text-[14px] font-semibold text-primary-foreground no-underline transition-colors duration-200 hover:opacity-90"
          >
            {copy.closing.cta}
            <ArrowRight size={15} aria-hidden="true" />
          </a>
          <button
            type="button"
            onClick={copyLink}
            className="rounded-full border border-border px-4 py-2.5 text-[14px] font-medium text-foreground hover:bg-hover"
          >
            {copied ? copy.closing.copied : copy.closing.copyLink}
          </button>
        </div>
        <div className="mt-5 flex flex-wrap gap-x-4 gap-y-1">
          {other ? (
            <button
              type="button"
              onClick={() => onOtherTour(other)}
              className="text-[13px] font-medium text-primary underline underline-offset-4"
            >
              {copy.closing.otherTour[finished as TourId]}
            </button>
          ) : null}
          <button
            type="button"
            onClick={onClose}
            className="text-[13px] font-medium text-text-dim underline underline-offset-4 hover:text-foreground"
          >
            {copy.closing.keepExploring}
          </button>
        </div>
      </div>
    </div>
  );
}
