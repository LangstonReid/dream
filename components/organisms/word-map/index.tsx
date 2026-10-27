"use client";

/**
 * The term map for the Dreams and Gives pages.
 *
 * An organizer looks at this once a visit to answer three questions in about
 * five seconds: what is this room asking for most, which categories dominate,
 * and where is demand going unserved. Everything here serves those three.
 *
 * It is deliberately not a word cloud. Rotated words are slower to read and a
 * random spiral relays differently on every load, so comparison is impossible.
 * Terms are horizontal, packed deterministically, and sized in five tiers, and
 * the category rail beside them answers the "which words, in which category"
 * question that a cloud alone cannot.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { Button } from "@/components/atoms/button";
import { fill } from "@/lib/copy/account";
import { entries } from "@/lib/copy/entries";
import type { Term, TermsResult } from "@/lib/organizer/terms";
import { categoryLabel } from "@/lib/organizer/vocabulary";

const copy = entries.word_map;

export type MapSide = "dream" | "give";

/**
 * Size, weight and opacity per tier.
 *
 * Size does the encoding: 32px against 13px is a difference nobody can miss.
 * Opacity only reinforces it, which is why the ramp is narrow. A wider ramp
 * reads better in a mockup and pushes the smallest terms under 4.5:1 against
 * the card, and a term an organizer cannot read is worth nothing however
 * elegantly it fades. Every tier here clears 4.5:1 in both themes.
 */
const TIERS: Record<number, { size: number; weight: number; opacity: number }> =
  {
    5: { size: 32, weight: 600, opacity: 1 },
    4: { size: 24, weight: 600, opacity: 0.97 },
    3: { size: 18, weight: 500, opacity: 0.94 },
    2: { size: 15, weight: 500, opacity: 0.91 },
    1: { size: 13, weight: 400, opacity: 0.88 },
  };

/**
 * Royal purple for dreams, teal for gives. Never category by hue: with
 * fifteen categories a legend would be unreadable and the colours would
 * fight the size encoding.
 */
const HUE: Record<MapSide, string> = {
  dream: "var(--map-dream-fg)",
  give: "var(--map-give-fg)",
};

/** Rough width of a term at a given tier, for the row packer. */
function measure(term: string, tier: number): number {
  const { size } = TIERS[tier];
  // 0.56em per character is close enough for a greedy packer, and keeps the
  // layout deterministic without a DOM measurement pass.
  return term.length * size * 0.56 + 8;
}

interface PackedRow {
  terms: Term[];
  height: number;
  /**
   * Where this row sits on screen. Rows stay in the DOM in count order so
   * tabbing walks the biggest terms first; CSS order does the visual
   * arrangement. Doing it the other way round would need positive tabindex,
   * which hijacks the tab order of the whole page.
   */
  order: number;
}

/**
 * Greedy row packing.
 *
 * The largest term takes the middle row, then rows alternate above and below,
 * each filled left to right and centred. Same input, same output, every time.
 */
function packRows(
  terms: Term[],
  width: number,
  maxHeight: number,
): PackedRow[] {
  if (terms.length === 0 || width <= 0) return [];

  // Fill rows in count order. This is also the DOM order.
  const packed: Array<{ terms: Term[]; height: number }> = [];
  let current: Term[] = [];
  let currentWidth = 0;
  let currentTier = terms[0]?.tier ?? 1;

  for (const term of terms) {
    const termWidth = measure(term.term, term.tier);
    const gap = current.length > 0 ? 10 : 0;
    if (current.length > 0 && currentWidth + gap + termWidth > width) {
      packed.push({ terms: current, height: TIERS[currentTier].size * 1.1 });
      current = [term];
      currentWidth = termWidth;
      currentTier = term.tier;
    } else {
      current.push(term);
      currentWidth += gap + termWidth;
      currentTier = Math.max(currentTier, term.tier);
    }
  }
  if (current.length > 0) {
    packed.push({ terms: current, height: TIERS[currentTier].size * 1.1 });
  }

  // Alternate outward from the middle so the biggest terms sit centre stage.
  // `visual` holds packing indices in the order they appear on screen.
  let visual: number[] = [];
  packed.forEach((_, i) => {
    if (i % 2 === 0) visual.push(i);
    else visual.unshift(i);
  });

  // Drop the smallest terms until it fits, never shrink below tier 1. The
  // smallest rows are the outermost ones.
  let total = visual.reduce((sum, i) => sum + packed[i].height + 6, -6);
  while (total > maxHeight && visual.length > 1) {
    const firstIsSmaller =
      packed[visual[0]].height <= packed[visual[visual.length - 1]].height;
    const dropAt = firstIsSmaller ? 0 : visual.length - 1;
    total -= packed[visual[dropAt]].height + 6;
    visual = visual.filter((_, i) => i !== dropAt);
  }

  const orderOf = new Map(
    visual.map((rowIndex, position) => [rowIndex, position]),
  );
  return packed
    .map((row, i) => ({ ...row, order: orderOf.get(i) ?? -1 }))
    .filter((row) => row.order >= 0);
}

function Skeleton({ side }: { side: MapSide }): React.ReactElement {
  return (
    <div className="flex h-[200px]">
      <div className="hidden w-[200px] shrink-0 border-r border-border p-3 lg:block">
        {[0, 1, 2, 3, 4].map((row) => (
          <div key={row} className="mb-3">
            <div className="h-3 w-24 rounded bg-surface-3 motion-safe:animate-pulse" />
            <div className="mt-1.5 h-[3px] w-full rounded bg-surface-3" />
          </div>
        ))}
      </div>
      <div className="flex flex-1 flex-col justify-center gap-3 p-4">
        {[
          [90, 140, 70, 110],
          [60, 100, 80, 130],
        ].map((widths, rowIndex) => (
          <div
            // biome-ignore lint/suspicious/noArrayIndexKey: fixed placeholder rows
            key={`skeleton-row-${side}-${rowIndex}`}
            className="flex justify-center gap-3"
          >
            {widths.map((w, i) => (
              <div
                // biome-ignore lint/suspicious/noArrayIndexKey: fixed placeholder pills
                key={`${w}-${i}`}
                style={{ width: w }}
                className="h-6 rounded-full bg-surface-3 motion-safe:animate-pulse"
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

/** Under five terms a cloud is dishonest, so those render as a bar list. */
function BarList({
  terms,
  side,
  selected,
  onSelect,
}: {
  terms: Term[];
  side: MapSide;
  selected: string | null;
  onSelect: (term: string) => void;
}): React.ReactElement {
  const max = Math.max(...terms.map((t) => t.count), 1);
  return (
    <ul className="flex h-full flex-col justify-center gap-2 px-4 py-3">
      {terms.map((term) => (
        <li key={term.term}>
          <button
            type="button"
            onClick={() => onSelect(term.term)}
            className="flex w-full items-center gap-3 rounded-sm px-1 py-1 text-left transition-colors hover:bg-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--org-accent,var(--primary))] focus-visible:ring-offset-2"
          >
            <span
              className="w-32 shrink-0 truncate text-[13px] font-medium"
              style={{
                color: HUE[side],
                opacity: selected && selected !== term.term ? 0.35 : 1,
              }}
            >
              {term.term}
            </span>
            <span className="h-2 flex-1 overflow-hidden rounded-full bg-surface-2">
              <span
                className="block h-full rounded-full"
                style={{
                  width: `${(term.count / max) * 100}%`,
                  backgroundColor: HUE[side],
                  opacity: 0.75,
                }}
              />
            </span>
            <span className="w-8 shrink-0 text-right text-[12px] tabular-nums text-muted-foreground">
              {term.count}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

export function WordMap({
  side,
  data,
  loading,
  error,
  onRetry,
  selectedTerm,
  onSelectTerm,
  selectedCategory,
  onSelectCategory,
}: {
  side: MapSide;
  data: TermsResult | null;
  loading: boolean;
  error: boolean;
  onRetry: () => void;
  selectedTerm: string | null;
  onSelectTerm: (term: string | null) => void;
  selectedCategory: string | null;
  onSelectCategory: (category: string | null) => void;
}): React.ReactElement {
  // A state ref, not useRef: the container only mounts once terms arrive, and
  // the observer has to attach then, not on the first render.
  const [mapEl, setMapEl] = useState<HTMLDivElement | null>(null);
  const [width, setWidth] = useState(0);
  const [hoveredCategory, setHoveredCategory] = useState<string | null>(null);
  const [hoveredTerm, setHoveredTerm] = useState<string | null>(null);
  // Re-pack on resize, debounced, with no animation.
  useEffect(() => {
    const el = mapEl;
    if (!el) return;
    let timer: ReturnType<typeof setTimeout>;
    const observer = new ResizeObserver(() => {
      clearTimeout(timer);
      timer = setTimeout(() => setWidth(el.clientWidth - 32), 100);
    });
    observer.observe(el);
    setWidth(el.clientWidth - 32);
    return () => {
      clearTimeout(timer);
      observer.disconnect();
    };
  }, [mapEl]);

  const terms = data?.terms ?? [];

  // The rail filters the map; the map is already filtered server side when a
  // category is selected, so only the hover preview happens here.
  const dimmedBy = hoveredCategory;

  const rows = useMemo(
    () => packRows(terms, width || 600, 200 - 32),
    [terms, width],
  );

  const clearOnEscape = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "Escape") onSelectTerm(null);
    },
    [onSelectTerm],
  );

  if (error) {
    return (
      <section className="flex h-[88px] flex-col items-center justify-center gap-2 rounded-lg border border-border bg-surface">
        <p className="text-[13px] text-muted-foreground">{copy.load_error}</p>
        <Button variant="outline" size="sm" onClick={onRetry}>
          {copy.retry}
        </Button>
      </section>
    );
  }

  if (loading) {
    return (
      <section className="overflow-hidden rounded-lg border border-border bg-surface">
        <Skeleton side={side} />
      </section>
    );
  }

  if (!data || data.total === 0) {
    return (
      <section className="flex h-16 items-center justify-center rounded-lg border border-border bg-surface px-4">
        <p className="text-[13px] text-muted-foreground">
          The map fills in as attendees share their{" "}
          {side === "dream" ? "dreams" : "gives"}.
        </p>
      </section>
    );
  }

  const railMax = Math.max(...data.categories.map((c) => c.count), 1);

  const railRows = [
    { id: null as string | null, label: copy.all, count: data.total },
    ...data.categories.map((c) => ({
      id: c.id,
      label: categoryLabel(c.id),
      count: c.count,
    })),
  ];

  return (
    <section className="overflow-hidden rounded-lg border border-border bg-surface">
      <div className="flex h-[200px] max-lg:h-auto max-lg:flex-col">
        {/* Category rail: which categories dominate, and the fast filter. */}
        <div className="relative hidden w-[200px] shrink-0 border-r border-border lg:block">
          <div className="h-full overflow-y-auto py-1">
            {railRows.map((row) => {
              const isActive = selectedCategory === row.id;
              return (
                <button
                  key={row.id ?? "all"}
                  type="button"
                  onClick={() => onSelectCategory(isActive ? null : row.id)}
                  onMouseEnter={() => setHoveredCategory(row.id)}
                  onMouseLeave={() => setHoveredCategory(null)}
                  onFocus={() => setHoveredCategory(row.id)}
                  onBlur={() => setHoveredCategory(null)}
                  aria-pressed={isActive}
                  className={[
                    "flex h-8 w-full flex-col justify-center px-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--org-accent,var(--primary))]",
                    isActive ? "bg-hover" : "hover:bg-hover",
                  ].join(" ")}
                >
                  <span className="flex items-baseline justify-between gap-2">
                    <span
                      className={[
                        "truncate text-[13px]",
                        isActive
                          ? "font-bold text-foreground"
                          : "text-muted-foreground",
                      ].join(" ")}
                    >
                      {row.label}
                    </span>
                    <span className="shrink-0 text-[13px] tabular-nums text-text-faint">
                      {row.count}
                    </span>
                  </span>
                  <span className="mt-1 block h-[3px] w-full rounded-full bg-surface-2">
                    <span
                      className="block h-full rounded-full"
                      style={{
                        width: `${(row.count / (row.id === null ? data.total : railMax)) * 100}%`,
                        backgroundColor: HUE[side],
                        opacity: isActive ? 1 : 0.6,
                      }}
                    />
                  </span>
                </button>
              );
            })}
          </div>
          {/* Signals there is more below without adding a scrollbar. */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-6 bg-gradient-to-t from-surface to-transparent"
          />
        </div>

        {/* Below 1024px the rail becomes a scrolling chip row. */}
        <div className="flex gap-1.5 overflow-x-auto border-b border-border px-3 py-2 lg:hidden">
          {railRows.map((row) => {
            const isActive = selectedCategory === row.id;
            return (
              <button
                key={row.id ?? "all"}
                type="button"
                onClick={() => onSelectCategory(isActive ? null : row.id)}
                aria-pressed={isActive}
                className={[
                  "shrink-0 rounded-full px-2.5 py-1 text-[12px] font-medium transition-colors",
                  isActive
                    ? "text-white"
                    : "bg-surface-2 text-muted-foreground hover:text-foreground",
                ].join(" ")}
                style={isActive ? { backgroundColor: HUE[side] } : undefined}
              >
                {row.label} {row.count}
              </button>
            );
          })}
        </div>

        {/* The map itself. Hidden below 640px; the table carries it there. */}
        {/* biome-ignore lint/a11y/noStaticElementInteractions: key handler only, so Escape clears a selection from anywhere inside the map */}
        <div
          ref={setMapEl}
          className="relative min-w-0 flex-1 max-lg:h-[160px] max-lg:flex-none max-sm:hidden"
          onKeyDown={clearOnEscape}
        >
          {terms.length === 0 ? (
            <p className="flex h-full items-center justify-center px-4 text-center text-[13px] text-muted-foreground">
              {copy.empty}
            </p>
          ) : terms.length < 5 ? (
            <BarList
              terms={terms}
              side={side}
              selected={selectedTerm}
              onSelect={(term) =>
                onSelectTerm(selectedTerm === term ? null : term)
              }
            />
          ) : (
            <div className="flex h-full flex-col items-center justify-center gap-1.5 px-4 py-4">
              {rows.map((row, rowIndex) => (
                <div
                  key={`row-${row.terms[0]?.term ?? rowIndex}`}
                  style={{ order: row.order }}
                  className="flex flex-wrap items-baseline justify-center gap-x-2.5"
                >
                  {row.terms.map((term) => {
                    const tier = TIERS[term.tier];
                    const inCategory =
                      !dimmedBy || Boolean(term.categories[dimmedBy]);
                    const isSelected = selectedTerm === term.term;
                    const dim =
                      (dimmedBy && !inCategory) ||
                      (selectedTerm !== null && !isSelected);
                    const top = Object.entries(term.categories)
                      .sort((a, b) => b[1] - a[1])
                      .slice(0, 2)
                      .map(([id]) => categoryLabel(id));

                    return (
                      <button
                        key={term.term}
                        type="button"
                        // Tab order follows count, which is the order terms
                        // are laid out in, not where they ended up visually.
                        onClick={() =>
                          onSelectTerm(isSelected ? null : term.term)
                        }
                        onMouseEnter={() => setHoveredTerm(term.term)}
                        onMouseLeave={() => setHoveredTerm(null)}
                        title={`${term.term}\n${fill(copy.tooltip_counts, {
                          count: term.count,
                          noun: entries[side].noun,
                          matched: term.matched,
                        })}${
                          top.length
                            ? `\n${fill(copy.tooltip_top, { categories: top.join(", ") })}`
                            : ""
                        }`}
                        aria-pressed={isSelected}
                        className="group relative max-w-full truncate rounded-sm px-1 leading-[1.1] transition-opacity duration-150 hover:underline hover:decoration-2 hover:underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--org-accent,var(--primary))] focus-visible:ring-offset-2 motion-safe:animate-in motion-safe:fade-in motion-safe:duration-[250ms] motion-reduce:transition-none"
                        style={{
                          fontSize: tier.size,
                          fontWeight: tier.weight,
                          color: HUE[side],
                          opacity: dim
                            ? 0.35
                            : isSelected || hoveredTerm === term.term
                              ? 1
                              : tier.opacity,
                          backgroundColor: isSelected
                            ? `color-mix(in srgb, ${HUE[side]} 12%, transparent)`
                            : undefined,
                          // Largest first, so the eye lands on what matters
                          // while the rest is still arriving.
                          animationDelay: `${(5 - term.tier) * 15}ms`,
                        }}
                      >
                        {term.term}
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
