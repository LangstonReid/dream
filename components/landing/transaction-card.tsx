"use client";

/**
 * One transaction, made by the visitor.
 *
 * A transaction on Dream is one dream, one give, two yeses. Pick a dream on
 * the left and the ring on the right holds that string and the give that
 * answers it while everything else drops back; the receipt fills in, row by
 * row, and says what would happen next. Picking the same dream again returns
 * the card to rest.
 *
 * Every lookup ships with the page. There is no request to wait for, so there
 * is no spinner: the pause between "Matching" and "Matched" is there to be
 * read, not to cover work.
 */

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { CARD } from "@/lib/copy/landing";
import { harpItem, harpPartner } from "@/lib/onboarding/harp";

/** The ring is the heaviest thing on the page, so it arrives after paint. */
const Harp = dynamic(
  () => import("@/components/organisms/onboarding/harp").then((m) => m.Harp),
  {
    ssr: false,
    loading: () => <RingRest />,
  },
);

interface Pair {
  key: string;
  dream: string;
  give: string;
  giveKey: string;
  strength: number;
}

/** Built once, from the room's own list. A chip with no give is a lie. */
const PAIRS: Pair[] = CARD.chips.flatMap(({ key, strength }) => {
  const dream = harpItem(key);
  const give = harpPartner(key);
  return dream && give
    ? [{ key, dream: dream.text, give: give.text, giveKey: give.key, strength }]
    : [];
});

type Phase = "idle" | "matching" | "matched";

export function TransactionCard(): React.ReactElement {
  const [picked, setPicked] = useState<string | null>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const timers = useRef<number[]>([]);

  useEffect(
    () => () => {
      for (const t of timers.current) window.clearTimeout(t);
    },
    [],
  );

  const pair = PAIRS.find((p) => p.key === picked) ?? null;
  const shown = phase === "matched" ? pair : null;

  function choose(next: Pair) {
    for (const t of timers.current) window.clearTimeout(t);
    timers.current = [];
    if (picked === next.key) {
      setPicked(null);
      setPhase("idle");
      return;
    }
    setPicked(next.key);
    setPhase("matching");
    const reduce = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    timers.current.push(
      window.setTimeout(() => setPhase("matched"), reduce ? 150 : 500),
    );
  }

  const status =
    phase === "idle"
      ? CARD.status.idle
      : phase === "matching"
        ? CARD.status.matching
        : CARD.status.matched;

  return (
    // A fieldset, because the chips and the receipt they fill are one group.
    <fieldset className="lp-card-shadow mx-auto w-full max-w-[1040px] rounded-lg border border-lp-line bg-lp-card p-5 sm:p-6">
      <legend className="sr-only">{CARD.aria}</legend>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-lp-line pb-3">
        <p className="text-lp-caption uppercase text-lp-ink-muted">
          {CARD.label}
        </p>
        <p
          className={[
            "shrink-0 whitespace-nowrap rounded-full px-3 py-1 text-lp-caption font-medium transition-colors duration-150 ease-lp",
            phase === "matched"
              ? "bg-lp-teal-soft text-lp-maker-ink"
              : "bg-lp-primary-soft text-lp-primary",
          ].join(" ")}
        >
          {status}
        </p>
      </div>

      <div className="grid gap-6 pt-5 md:grid-cols-[minmax(0,4fr)_minmax(0,6fr)] md:gap-10">
        {/* On phones the chips lead: the one thing to do here should not sit
            below a full screen of ring. */}
        <div className="order-1">
          <p className="text-lp-caption uppercase text-lp-ink-muted">
            {CARD.pick}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {PAIRS.map((p) => {
              const on = picked === p.key;
              return (
                <button
                  key={p.key}
                  type="button"
                  aria-pressed={on}
                  onClick={() => choose(p)}
                  className={[
                    "rounded-full border px-3.5 py-2 text-left text-lp-body-sm transition duration-150",
                    on
                      ? "border-lp-primary bg-lp-primary-soft text-lp-primary"
                      : "border-lp-line-strong text-lp-ink-body hover:border-lp-primary hover:text-lp-ink",
                  ].join(" ")}
                  style={{
                    transitionTimingFunction: on
                      ? "var(--lp-spring)"
                      : "var(--lp-ease)",
                  }}
                >
                  {p.dream}
                </button>
              );
            })}
          </div>

          <dl className="mt-6" aria-live="polite">
            <Row label={CARD.rows.dream} index={0} filled={Boolean(shown)}>
              <span
                className={
                  shown
                    ? "font-heading text-[20px] leading-snug text-lp-navy"
                    : "text-lp-ink-muted"
                }
              >
                {shown ? shown.dream : CARD.idle.dream}
              </span>
            </Row>
            <Row label={CARD.rows.give} index={1} filled={Boolean(shown)}>
              <span className={shown ? "text-lp-ink" : "text-lp-ink-muted"}>
                {shown ? shown.give : CARD.idle.give}
              </span>
            </Row>
            <Row label={CARD.rows.strength} index={2} filled={Boolean(shown)}>
              <span className="flex items-center justify-end gap-3">
                <span
                  aria-hidden="true"
                  className="h-1 w-24 overflow-hidden rounded-full bg-lp-line"
                >
                  <span
                    className="block h-full rounded-full bg-lp-maker transition-[width] duration-[400ms] ease-lp"
                    style={{ width: shown ? `${shown.strength}%` : "0%" }}
                  />
                </span>
                <span
                  className={`tabular-nums ${shown ? "text-lp-ink" : "text-lp-ink-muted"}`}
                >
                  {shown ? `${shown.strength}%` : CARD.idle.strength}
                </span>
              </span>
            </Row>
            <Row
              label={CARD.rows.status}
              index={3}
              filled={Boolean(shown)}
              last
            >
              <span className={shown ? "text-lp-ink" : "text-lp-ink-muted"}>
                {shown ? CARD.matchedStatus : CARD.idle.status}
              </span>
            </Row>
          </dl>

          <p className="mt-4 text-lp-body-sm text-lp-ink-body">
            {CARD.consent}
          </p>

          {/* The one sentence a screen reader needs when the ring changes. */}
          <p className="sr-only" aria-live="polite">
            {shown ? CARD.announce(shown.dream, shown.give) : ""}
          </p>
        </div>

        {/* The engine. */}
        <div className="order-2">
          <div className="mx-auto w-full max-w-[320px] md:max-w-[520px]">
            <Harp
              decorative
              highlight={shown ? [shown.key, shown.giveKey] : null}
            />
          </div>
          {/* The mechanism, named once. The ring carries its own hint. */}
          <p className="mx-auto mt-2 max-w-[42ch] text-center text-lp-body-sm text-lp-ink-body">
            {CARD.engine}
          </p>
        </div>
      </div>
    </fieldset>
  );
}

function Row({
  label,
  children,
  index,
  filled,
  last = false,
}: {
  label: string;
  children: React.ReactNode;
  index: number;
  filled: boolean;
  last?: boolean;
}) {
  return (
    <div
      className={`flex items-baseline justify-between gap-4 py-2.5 ${last ? "" : "border-b border-lp-line"}`}
    >
      <dt className="text-lp-caption uppercase text-lp-ink-muted">{label}</dt>
      <dd
        // Re-keyed per state so each row deals itself in, top to bottom.
        key={`${filled}-${label}`}
        className={`min-w-0 flex-1 text-right text-lp-body ${filled ? "lp-row-in" : ""}`}
        style={filled ? { animationDelay: `${index * 120}ms` } : undefined}
      >
        {children}
      </dd>
    </div>
  );
}

/** The ring's resting shape, drawn while the real one loads. */
function RingRest(): React.ReactElement {
  return (
    <div className="mx-auto aspect-square w-full max-w-[520px]">
      <svg viewBox="0 0 100 100" className="size-full" aria-hidden="true">
        <circle
          cx="50"
          cy="50"
          r="34"
          fill="none"
          stroke="var(--lp-line-strong)"
          strokeWidth="0.4"
        />
        <path
          d="M 20 38 Q 50 52 80 34"
          fill="none"
          stroke="var(--lp-catcher)"
          strokeWidth="0.5"
          strokeOpacity="0.5"
        />
        <path
          d="M 18 56 Q 50 62 82 50"
          fill="none"
          stroke="var(--lp-maker)"
          strokeWidth="0.5"
          strokeOpacity="0.5"
        />
      </svg>
    </div>
  );
}
