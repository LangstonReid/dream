/**
 * The three product frames above the steps.
 *
 * Drawn, not screenshotted: no image requests, sharp at any size, and they
 * cannot go stale against the product. Every length is in `em` and each
 * frame's font size comes from its container width, so a frame scales as one
 * picture when its card grows.
 *
 * Each one shows a single moment: a dream being written, the pair the engine
 * found, and the introduction that followed. Read left to right they are the
 * same transaction the hero card makes.
 */

import { FRAMES } from "@/lib/copy/landing";

/** A sample organizer's colour, for the joining frame only. */
const ORG = "var(--lp-sample-org)";

const shell =
  "flex h-full w-full flex-col overflow-hidden bg-lp-paper text-[calc(1.15cqw+0.34rem)]";

/** Ask: one dream, typed, with its category chosen. */
export function AskFrame(): React.ReactElement {
  const f = FRAMES.ask;
  return (
    <div className={`${shell} px-[2.2em] py-[1.9em]`}>
      <p className="flex items-center gap-[0.6em] text-[0.85em] font-semibold text-lp-navy">
        <span
          aria-hidden="true"
          className="grid size-[1.7em] place-items-center rounded-[0.3em] text-[0.85em] text-white"
          style={{ background: ORG }}
        >
          N
        </span>
        {f.org}
      </p>

      <p className="mt-[1.5em] text-[0.75em] uppercase tracking-[0.12em] text-lp-ink-muted">
        {f.step}
      </p>
      <p className="mt-[0.35em] font-heading text-[1.9em] leading-[1.1] text-lp-navy">
        {f.question}
      </p>

      <span className="mt-[1em] flex flex-wrap gap-[0.4em]">
        {f.categories.map((c, i) => (
          <span
            key={c}
            className="rounded-full border px-[0.9em] py-[0.35em] text-[0.8em]"
            style={
              i === f.chosen
                ? { background: ORG, borderColor: ORG, color: "var(--lp-card)" }
                : {
                    borderColor: "var(--lp-line-strong)",
                    color: "var(--lp-ink-body)",
                  }
            }
          >
            {c}
          </span>
        ))}
      </span>

      <span className="mt-[1em] block rounded-[0.4em] border border-lp-line-strong bg-lp-card px-[0.9em] py-[0.7em] text-[0.95em] leading-[1.4] text-lp-ink">
        {f.dream}
        {/* The caret: the sentence was typed by the person, just now. */}
        <span
          aria-hidden="true"
          className="ml-[0.1em] inline-block h-[1.05em] w-[0.08em] translate-y-[0.18em] bg-lp-navy"
        />
      </span>
      <span className="mt-[0.45em] text-[0.7em] text-lp-ink-muted">
        {f.counter}
      </span>
    </div>
  );
}

/**
 * Match: the ring, cropped, holding one pair.
 *
 * Hand-drawn at a fixed geometry rather than the live canvas: this is a
 * picture of the engine, so it must be still, cheap and identical every load.
 */
export function MatchFrame(): React.ReactElement {
  const f = FRAMES.match;
  const R = 34;
  const at = (deg: number, r = R) => {
    const a = ((deg - 90) * Math.PI) / 180;
    return [50 + r * Math.cos(a), 50 + r * Math.sin(a)] as const;
  };
  // The room behind the pair: chords between points on the same circle, at a
  // fixed golden step so the weave is dense but never repeats a figure.
  const weave = Array.from({ length: 52 }, (_, i) => {
    const a = i * 137.508;
    const b = a + 96 + (i % 7) * 13;
    const [x1, y1] = at(a);
    const [x2, y2] = at(b);
    return { x1, y1, x2, y2, o: 0.05 + (i % 3) * 0.035 };
  });
  // Two strings climbing into one category node at the top: the shape of a
  // match, read in one glance.
  const [dx, dy] = at(215);
  const [gx, gy] = at(145);
  const [cxp, cyp] = at(0);

  return (
    <div
      className={`${shell} items-center justify-center px-[1.4em] py-[1.4em]`}
    >
      <svg
        viewBox="0 0 100 100"
        className="h-[70%] w-auto"
        role="img"
        aria-label={`${f.dream}, matched with ${f.give}`}
      >
        <circle
          cx="50"
          cy="50"
          r={R}
          fill="none"
          stroke="var(--lp-line-strong)"
          strokeWidth="0.35"
        />
        {weave.map((c) => (
          <line
            key={`${c.x1.toFixed(2)}-${c.y1.toFixed(2)}-${c.x2.toFixed(2)}`}
            x1={c.x1}
            y1={c.y1}
            x2={c.x2}
            y2={c.y2}
            stroke="var(--lp-ink)"
            strokeOpacity={c.o}
            strokeWidth="0.3"
          />
        ))}

        {/* The pair, held: a dream and a give, strung to the same category. */}
        <path
          d={`M ${dx} ${dy} Q 50 50 ${cxp} ${cyp}`}
          fill="none"
          stroke="var(--lp-catcher)"
          strokeWidth="1"
          strokeLinecap="round"
        />
        <path
          d={`M ${gx} ${gy} Q 50 50 ${cxp} ${cyp}`}
          fill="none"
          stroke="var(--lp-maker)"
          strokeWidth="1"
          strokeLinecap="round"
        />
        <circle cx={dx} cy={dy} r="1.8" fill="var(--lp-catcher)" />
        <circle cx={gx} cy={gy} r="1.8" fill="var(--lp-maker)" />
        <circle
          cx={cxp}
          cy={cyp}
          r="2.4"
          fill="var(--lp-card)"
          stroke="var(--lp-ink)"
          strokeOpacity="0.45"
          strokeWidth="0.5"
        />
      </svg>

      <span className="mt-[1.1em] w-full max-w-[23em] text-[0.92em] leading-[1.4]">
        <span className="flex items-baseline gap-[0.7em]">
          <span
            className="w-[4.4em] shrink-0 text-[0.8em] font-semibold uppercase tracking-[0.1em]"
            style={{ color: "var(--lp-catcher)" }}
          >
            {f.dreamLabel}
          </span>
          <span className="text-lp-ink">{f.dream}</span>
        </span>
        <span className="mt-[0.4em] flex items-baseline gap-[0.7em]">
          <span
            className="w-[4.4em] shrink-0 text-[0.8em] font-semibold uppercase tracking-[0.1em]"
            style={{ color: "var(--lp-maker-ink)" }}
          >
            {f.giveLabel}
          </span>
          <span className="text-lp-ink">{f.give}</span>
        </span>
      </span>
    </div>
  );
}

/** Introduce: both sides said yes, so the details moved. */
export function IntroduceFrame(): React.ReactElement {
  const f = FRAMES.introduce;
  return (
    <div className={`${shell} justify-center px-[2.2em] py-[1.9em]`}>
      <span className="flex items-center justify-center gap-[0.9em]">
        <Face initials="PR" tone="var(--lp-catcher)" label={f.you} />
        <span
          aria-hidden="true"
          className="h-[0.08em] w-[2.2em] bg-lp-line-strong"
        />
        <Face initials="DO" tone="var(--lp-maker)" label={f.them} />
      </span>

      <span className="mt-[1.3em] flex items-center justify-center gap-[0.6em]">
        <Tick />
        <span className="text-[0.85em] font-medium text-lp-maker-ink">
          {f.accepted}
        </span>
        <span aria-hidden="true" className="text-[0.85em] text-lp-ink-muted">
          ·
        </span>
        <Tick />
        <span className="text-[0.85em] font-medium text-lp-maker-ink">
          {f.accepted}
        </span>
      </span>

      <span className="mt-[1.3em] block border-t border-lp-line pt-[1em] text-center text-[1.05em] leading-[1.45] text-lp-ink">
        {f.note}
      </span>
      <span className="mt-[0.7em] text-center text-[0.78em] uppercase tracking-[0.12em] text-lp-ink-muted">
        {f.line}
      </span>
    </div>
  );
}

function Face({
  initials,
  tone,
  label,
}: {
  initials: string;
  tone: string;
  label: string;
}) {
  return (
    <span className="flex flex-col items-center gap-[0.45em]">
      <span
        aria-hidden="true"
        className="grid size-[3.4em] place-items-center rounded-full border-[0.12em] bg-lp-card text-[0.95em] font-semibold text-lp-navy"
        style={{ borderColor: tone }}
      >
        {initials}
      </span>
      <span className="text-[0.85em] text-lp-ink-body">{label}</span>
    </span>
  );
}

function Tick() {
  return (
    <svg
      viewBox="0 0 16 16"
      className="size-[1em] shrink-0"
      aria-hidden="true"
      style={{ color: "var(--lp-maker-ink)" }}
    >
      <path
        d="M3 8.5l3.2 3.2L13 4.8"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
