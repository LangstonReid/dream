"use client";

/**
 * The pieces of the organizer's Analytics page. Each chart is plain HTML or
 * SVG in the Dream brand: Dream purple for the room's own progress, the
 * dream catcher purple for Dreams, the dream maker teal for Gives. Every chart
 * has a hover read-out and, where it has more than a handful of values, a
 * table view.
 */

import { format, parseISO } from "date-fns";
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { Avatar } from "@/components/atoms/avatar";
import { analytics as copy } from "@/lib/copy/analytics";
import type {
  ActivitySeries,
  Ask,
  CategoryBalance,
  Helper,
} from "@/lib/organizer/room-report";
import { shortName } from "@/lib/organizer/room-report";
import type { Attendee } from "@/types/entities";

const n = (value: number): string => value.toLocaleString("en-US");

/* ── Frame ─────────────────────────────────────────────────────────────── */

export function Section({
  eyebrow,
  title,
  insight,
  children,
  aside,
}: {
  eyebrow: string;
  title: string;
  insight?: string;
  children: React.ReactNode;
  aside?: React.ReactNode;
}): React.ReactElement {
  return (
    <section className="room-report-section border border-border bg-surface p-5 sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-[720px]">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-primary">
            {eyebrow}
          </p>
          <h2 className="mt-2 font-display text-[26px] leading-[1.15] text-heading sm:text-[30px]">
            {title}
          </h2>
          {insight ? (
            <p className="mt-2 text-[15px] leading-[1.6] text-text-dim">
              {insight}
            </p>
          ) : null}
        </div>
        {aside}
      </div>
      <div className="mt-6">{children}</div>
    </section>
  );
}

export function Stat({
  label,
  value,
  hint,
  share,
}: {
  label: string;
  value: string;
  hint: string;
  share?: string;
}): React.ReactElement {
  return (
    <div className="border-t border-border pt-4">
      <p className="text-[13px] font-semibold text-foreground">{label}</p>
      <p className="mt-2 flex items-baseline gap-2">
        <span className="font-display text-[44px] leading-none tracking-[-0.02em] text-heading tabular-nums">
          {value}
        </span>
        {share ? (
          <span className="text-[13px] font-medium text-text-faint tabular-nums">
            {share}
          </span>
        ) : null}
      </p>
      <p className="mt-2 text-[12px] leading-snug text-text-faint">{hint}</p>
    </div>
  );
}

function TableToggle({
  open,
  onToggle,
}: {
  open: boolean;
  onToggle: () => void;
}): React.ReactElement {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={open}
      className="room-report-hide-print rounded-full border border-border px-3 py-1.5 text-[12px] font-medium text-foreground hover:bg-hover"
    >
      {open ? copy.hideTable : copy.showTable}
    </button>
  );
}

function Swatch({ color }: { color: string }): React.ReactElement {
  return (
    <span
      aria-hidden="true"
      className="inline-block h-2.5 w-2.5 shrink-0 rounded-full"
      style={{ background: color }}
    />
  );
}

/* ── Question 1: funnel ────────────────────────────────────────────────── */

export interface FunnelRow {
  label: string;
  count: number;
}

export function FunnelBars({
  rows,
  total,
}: {
  rows: FunnelRow[];
  total: number;
}): React.ReactElement {
  return (
    <ol className="space-y-4">
      {rows.map((row, i) => {
        const width = total > 0 ? (row.count / total) * 100 : 0;
        const drop = i > 0 ? rows[i - 1].count - row.count : 0;
        return (
          <li key={row.label}>
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-[14px] font-medium text-foreground">
                <span className="mr-2 tabular-nums text-text-faint">
                  {i + 1}
                </span>
                {row.label}
              </span>
              <span className="text-[14px] tabular-nums text-text-dim">
                <span className="font-semibold text-foreground">
                  {n(row.count)}
                </span>{" "}
                · {copy.pct(row.count, total)}
              </span>
            </div>
            <div
              className="mt-2 h-3 w-full bg-surface-2"
              title={`${row.label}: ${n(row.count)} (${copy.pct(row.count, total)} ${copy.funnel.ofJoined})`}
            >
              <div
                className="h-full rounded-r-[4px] bg-primary motion-safe:transition-[width] motion-safe:duration-500"
                style={{
                  width: `${Math.max(width, row.count > 0 ? 0.8 : 0)}%`,
                }}
              />
            </div>
            {drop > 0 ? (
              <p className="mt-1 text-[12px] tabular-nums text-text-faint">
                −{n(drop)}
              </p>
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}

export function WaitingList({
  people,
  eventId,
}: {
  people: Attendee[];
  eventId: string;
}): React.ReactElement {
  const shown = people.slice(0, 5);
  return (
    <div className="flex h-full flex-col border border-border bg-background p-5">
      <p className="text-[13px] font-semibold text-foreground">
        {copy.funnel.waitingTitle}
      </p>
      <p className="mt-2 font-display text-[44px] leading-none text-heading tabular-nums">
        {n(people.length)}
      </p>
      <p className="mt-2 text-[13px] leading-snug text-text-dim">
        {copy.funnel.waitingBody(people.length)}
      </p>
      {shown.length > 0 ? (
        <ul className="mt-4 space-y-2.5">
          {shown.map((a) => (
            <li key={a.id} className="flex items-center gap-2.5">
              <Avatar name={a.name} email={a.email} size="sm" />
              <span className="truncate text-[13px] text-foreground">
                {shortName(a.name)}
              </span>
            </li>
          ))}
          {people.length > shown.length ? (
            <li className="text-[12px] text-text-faint">
              {copy.funnel.more(people.length - shown.length)}
            </li>
          ) : null}
        </ul>
      ) : null}
      {people.length > 0 ? (
        <Link
          href={`/dashboard/events/${eventId}/matches`}
          className="room-report-hide-print mt-auto inline-flex items-center gap-1.5 pt-5 text-[13px] font-semibold text-primary no-underline hover:underline"
        >
          {copy.funnel.waitingCta}
          <ArrowRight size={14} aria-hidden="true" />
        </Link>
      ) : null}
    </div>
  );
}

/* ── Question 2: wants and offers ──────────────────────────────────────── */

const DREAM_COLOR = "var(--role-catcher)";
const GIVE_COLOR = "var(--role-maker)";

export function BalanceChart({
  rows,
}: {
  rows: CategoryBalance[];
}): React.ReactElement {
  const [table, setTable] = useState(false);
  const max = Math.max(1, ...rows.flatMap((r) => [r.dreams, r.gives]));
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-x-5 gap-y-1 text-[13px] text-text-dim">
          <span className="inline-flex items-center gap-2">
            <Swatch color={DREAM_COLOR} />
            <span className="font-semibold text-foreground">
              {copy.balance.wanted}
            </span>
            {copy.balance.wantedHint}
          </span>
          <span className="inline-flex items-center gap-2">
            <Swatch color={GIVE_COLOR} />
            <span className="font-semibold text-foreground">
              {copy.balance.offered}
            </span>
            {copy.balance.offeredHint}
          </span>
        </div>
        <TableToggle open={table} onToggle={() => setTable((t) => !t)} />
      </div>

      {table ? (
        <table className="mt-5 w-full text-[14px]">
          <caption className="sr-only">{copy.balance.tableCaption}</caption>
          <thead>
            <tr className="border-b border-border text-left text-[12px] text-text-faint">
              <th className="py-2 font-medium">Category</th>
              <th className="py-2 text-right font-medium">
                {copy.balance.wanted}
              </th>
              <th className="py-2 text-right font-medium">
                {copy.balance.offered}
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.category} className="border-b border-border">
                <td className="py-2 text-foreground">{r.category}</td>
                <td className="py-2 text-right tabular-nums">{n(r.dreams)}</td>
                <td className="py-2 text-right tabular-nums">{n(r.gives)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <ul className="mt-5">
          {rows.map((r) => (
            <li
              key={r.category}
              className="grid grid-cols-[minmax(0,1fr)_minmax(110px,160px)_minmax(0,1fr)] items-center gap-3 rounded-sm py-1.5 hover:bg-hover sm:gap-4"
              title={`${r.category}: ${copy.balance.tooltip(r.dreams, r.gives)}`}
            >
              <div className="flex items-center justify-end gap-2">
                <span className="text-[13px] font-semibold tabular-nums text-foreground">
                  {n(r.dreams)}
                </span>
                <span
                  className="h-4 rounded-l-[4px] motion-safe:transition-[width] motion-safe:duration-500"
                  style={{
                    width: `${(r.dreams / max) * 100}%`,
                    background: DREAM_COLOR,
                    minWidth: r.dreams > 0 ? 3 : 0,
                  }}
                />
              </div>
              <span className="truncate text-center text-[13px] text-text-dim">
                {r.category}
              </span>
              <div className="flex items-center gap-2">
                <span
                  className="h-4 rounded-r-[4px] motion-safe:transition-[width] motion-safe:duration-500"
                  style={{
                    width: `${(r.gives / max) * 100}%`,
                    background: GIVE_COLOR,
                    minWidth: r.gives > 0 ? 3 : 0,
                  }}
                />
                <span className="text-[13px] font-semibold tabular-nums text-foreground">
                  {n(r.gives)}
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/* ── Question 3: what people are working toward ────────────────────────── */

export function AskCards({ asks }: { asks: Ask[] }): React.ReactElement {
  return (
    <ol className="grid gap-4 md:grid-cols-3">
      {asks.map((ask, i) => (
        <li
          key={ask.category}
          className="flex flex-col border border-border bg-background p-5"
        >
          <div className="flex items-baseline justify-between gap-3">
            <span className="font-display text-[28px] leading-none text-text-faint">
              {i + 1}
            </span>
            <span className="text-[12px] font-medium tabular-nums text-text-faint">
              {copy.asks.count(ask.count)}
            </span>
          </div>
          <p className="mt-3 text-[15px] font-semibold text-foreground">
            {ask.category}
          </p>
          <blockquote className="mt-3 font-display text-[19px] leading-[1.4] text-heading">
            “{ask.quote}”
          </blockquote>
          {ask.by ? (
            <p className="mt-auto pt-4 text-[13px] text-text-faint">{ask.by}</p>
          ) : null}
        </li>
      ))}
    </ol>
  );
}

/* ── Question 4: activity ──────────────────────────────────────────────── */

const ticks = (max: number): number[] => {
  if (max <= 0) return [0];
  const raw = max / 3;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map((m) => m * pow).find((s) => s >= raw) ?? pow;
  const out: number[] = [];
  for (let v = 0; v <= max + step * 0.01; v += step) out.push(v);
  if (out[out.length - 1] < max) out.push(out[out.length - 1] + step);
  return out;
};

export function ActivityChart({
  series,
}: {
  series: ActivitySeries;
}): React.ReactElement {
  const [hover, setHover] = useState<number | null>(null);
  const [table, setTable] = useState(false);
  const { buckets, unit } = series;
  const max = Math.max(0, ...buckets.map((b) => b.introductions));
  const axis = ticks(max);
  const top = axis[axis.length - 1] || 1;
  const W = 720;
  const H = 220;
  const padL = 40;
  const padB = 26;
  const plotW = W - padL - 8;
  const plotH = H - padB - 8;
  const slot = plotW / buckets.length;
  const bar = Math.min(24, Math.max(3, slot - 2));
  const y = (v: number) => 8 + plotH - (v / top) * plotH;
  const label = (start: string) =>
    unit === "day"
      ? format(parseISO(start), "MMM d")
      : `${copy.activity.weekOf} ${format(parseISO(start), "MMM d")}`;
  const every = Math.max(1, Math.ceil(buckets.length / 7));
  const active = hover !== null ? buckets[hover] : null;

  if (max === 0)
    return <p className="text-[14px] text-text-faint">{copy.activity.empty}</p>;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-x-5 gap-y-1 text-[13px] text-text-dim">
          <span className="inline-flex items-center gap-2">
            <Swatch color="var(--primary-tint-bd)" />
            {copy.activity.introductions}{" "}
            {unit === "day" ? copy.activity.perDay : copy.activity.perWeek}
          </span>
          <span className="inline-flex items-center gap-2">
            <Swatch color="var(--primary)" />
            {copy.activity.accepted}
          </span>
        </div>
        <TableToggle open={table} onToggle={() => setTable((t) => !t)} />
      </div>

      {table ? (
        <table className="mt-5 w-full text-[14px]">
          <caption className="sr-only">{copy.activity.tableCaption}</caption>
          <thead>
            <tr className="border-b border-border text-left text-[12px] text-text-faint">
              <th className="py-2 font-medium">
                {unit === "day" ? "Day" : "Week"}
              </th>
              <th className="py-2 text-right font-medium">
                {copy.activity.introductions}
              </th>
              <th className="py-2 text-right font-medium">
                {copy.activity.accepted}
              </th>
            </tr>
          </thead>
          <tbody>
            {buckets.map((b) => (
              <tr key={b.start} className="border-b border-border">
                <td className="py-2">{label(b.start)}</td>
                <td className="py-2 text-right tabular-nums">
                  {n(b.introductions)}
                </td>
                <td className="py-2 text-right tabular-nums">
                  {n(b.accepted)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <div className="relative mt-4">
          <svg
            viewBox={`0 0 ${W} ${H}`}
            className="h-auto w-full overflow-visible"
            role="img"
            aria-label={`${copy.activity.introductions} ${unit === "day" ? copy.activity.perDay : copy.activity.perWeek}, highest ${n(max)}`}
            onMouseLeave={() => setHover(null)}
          >
            {axis.map((v) => (
              <g key={v}>
                <line
                  x1={padL}
                  x2={W - 8}
                  y1={y(v)}
                  y2={y(v)}
                  stroke="var(--border)"
                  strokeWidth={1}
                />
                <text
                  x={padL - 8}
                  y={y(v) + 4}
                  textAnchor="end"
                  fontSize={11}
                  fill="var(--text-faint)"
                >
                  {v >= 10_000 ? `${Math.round(v / 1000)}K` : n(v)}
                </text>
              </g>
            ))}
            {buckets.map((b, i) => {
              const cx = padL + slot * i + slot / 2;
              const dim = hover !== null && hover !== i;
              return (
                // biome-ignore lint/a11y/noStaticElementInteractions: hover read-out; the same values are in the table view.
                <g
                  key={b.start}
                  onMouseEnter={() => setHover(i)}
                  opacity={dim ? 0.45 : 1}
                >
                  <rect
                    x={padL + slot * i}
                    y={8}
                    width={slot}
                    height={plotH}
                    fill="transparent"
                  />
                  {b.introductions > 0 ? (
                    <path
                      d={columnPath(
                        cx - bar / 2,
                        y(b.introductions),
                        bar,
                        y(0),
                      )}
                      fill="var(--primary-tint-bd)"
                    />
                  ) : null}
                  {b.accepted > 0 ? (
                    <path
                      d={columnPath(
                        cx - bar / 2,
                        y(b.accepted),
                        bar,
                        y(0),
                        b.accepted === b.introductions,
                      )}
                      fill="var(--primary)"
                    />
                  ) : null}
                  {i % every === 0 ? (
                    <text
                      x={cx}
                      y={H - 6}
                      textAnchor="middle"
                      fontSize={11}
                      fill="var(--text-faint)"
                    >
                      {format(parseISO(b.start), "MMM d")}
                    </text>
                  ) : null}
                </g>
              );
            })}
          </svg>
          {active && hover !== null ? (
            <div
              className="pointer-events-none absolute top-0 z-10 -translate-x-1/2 border border-border bg-surface px-3 py-2 text-[12px] shadow-[0_8px_24px_rgba(27,21,23,0.12)]"
              style={{
                left: `${((padL + slot * hover + slot / 2) / W) * 100}%`,
              }}
            >
              <p className="font-semibold text-foreground">
                {label(active.start)}
              </p>
              <p className="mt-0.5 tabular-nums text-text-dim">
                {n(active.introductions)}{" "}
                {copy.activity.introductions.toLowerCase()}
              </p>
              <p className="tabular-nums text-text-dim">
                {n(active.accepted)} {copy.activity.accepted.toLowerCase()}
              </p>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}

/** A column with a 4px rounded top and a square base. */
function columnPath(
  x: number,
  top: number,
  w: number,
  base: number,
  rounded = true,
): string {
  const r = rounded ? Math.min(4, w / 2, (base - top) / 2) : 0;
  return `M${x},${base} V${top + r} Q${x},${top} ${x + r},${top} H${x + w - r} Q${x + w},${top} ${x + w},${top + r} V${base} Z`;
}

/* ── People ────────────────────────────────────────────────────────────── */

export function Helpers({
  helpers,
}: {
  helpers: Helper[];
}): React.ReactElement {
  if (helpers.length === 0)
    return (
      <p className="text-[14px] text-text-faint">{copy.people.helpersEmpty}</p>
    );
  const top = helpers[0]?.helped ?? 1;
  return (
    <ol className="space-y-3">
      {helpers.map((h, i) => (
        <li key={h.attendee.id} className="flex items-center gap-3">
          <span className="w-4 text-right text-[13px] tabular-nums text-text-faint">
            {i + 1}
          </span>
          <Avatar
            name={h.attendee.name}
            email={h.attendee.email}
            photoUrl={h.attendee.photoUrl}
            size="sm"
          />
          <span className="w-36 truncate text-[14px] text-foreground sm:w-44">
            {h.attendee.name}
          </span>
          <span className="h-2 flex-1 bg-surface-2">
            <span
              className="block h-full rounded-r-[4px]"
              style={{
                width: `${(h.helped / top) * 100}%`,
                background: GIVE_COLOR,
              }}
            />
          </span>
          <span className="w-8 text-right text-[13px] font-semibold tabular-nums text-foreground">
            {n(h.helped)}
          </span>
        </li>
      ))}
    </ol>
  );
}

export interface CompareRow {
  id: string;
  name: string;
  people: number;
  perHundred: number;
  current: boolean;
}

export function CompareBars({
  rows,
}: {
  rows: CompareRow[];
}): React.ReactElement {
  const top = Math.max(1, ...rows.map((r) => r.perHundred));
  return (
    <ul className="space-y-4">
      {rows.map((r) => (
        <li key={r.id}>
          <div className="flex items-baseline justify-between gap-3">
            <span
              className={`truncate text-[14px] ${r.current ? "font-semibold text-foreground" : "text-text-dim"}`}
            >
              {r.name}
              {r.current ? (
                <span className="ml-2 text-[12px] font-medium text-primary">
                  {copy.compare.thisRoom}
                </span>
              ) : null}
            </span>
            <span className="text-[14px] font-semibold tabular-nums text-foreground">
              {Math.round(r.perHundred)}
            </span>
          </div>
          <div
            className="mt-1.5 h-2.5 w-full bg-surface-2"
            title={`${r.name}: ${Math.round(r.perHundred)} per 100, ${copy.compare.people(r.people)}`}
          >
            <div
              className="h-full rounded-r-[4px]"
              style={{
                width: `${(r.perHundred / top) * 100}%`,
                background: r.current
                  ? "var(--primary)"
                  : "var(--border-strong)",
              }}
            />
          </div>
          <p className="mt-1 text-[12px] text-text-faint">
            {copy.compare.people(r.people)}
          </p>
        </li>
      ))}
    </ul>
  );
}
