"use client";

import {
  ROPE,
  ROPE_DARK,
  ROPE_LIGHT,
} from "@/components/atoms/knot-mark/knot-mark";

/**
 * Three matched pairs, shown on Step 4.
 *
 * Each pair is a dream and the person who can grant it, tied together by a red
 * string knotted through a punched hole in each card. The tie is the point:
 * an attendee should read this and understand the promise without a caption.
 *
 * The content is fixed. These are the product's illustration of what a match
 * looks like, not a preview of this attendee's own matches.
 */

const PAIRS: Array<{
  category: string;
  dreamer: Person;
  giver: Person;
}> = [
  {
    category: "Introductions",
    dreamer: {
      name: "Maya Okafor",
      title: "Founder, Ripenote",
      text: "I want an intro to a buyer at a regional grocery chain, because we keep stalling once a pilot reaches procurement.",
    },
    giver: {
      name: "David Tran",
      title: "Former COO, GreenSpace",
      text: "I sold into three regional grocery chains and still know the category buyers, so I can make the introduction and tell you what they will ask.",
    },
  },
  {
    category: "Job",
    dreamer: {
      name: "Jordan Ellis",
      title: "Product Design Student, AHaus",
      text: "I want a paid design internship at an early startup this winter 2026, and my strongest skill is turning messy ideas into clean interfaces.",
    },
    giver: {
      name: "Priya Raman",
      title: "Head of Design, XLR",
      text: "I am hiring design/product interns for my 14-person team this 2026/2027, I've mentored 12 interns into full-time roles, and I look for proactive people with taste and the technical ability to act on their taste.",
    },
  },
  {
    category: "Travel",
    dreamer: {
      name: "Sam Whitfield",
      title: "Barber & Owner, Fade District",
      text: "I'm taking my first trip to Japan in November and really want someone who's been to Tokyo to plan two weeks beyond the obvious touristy stops.",
    },
    giver: {
      name: "Kenji Morales",
      title: "Photographer, Kenmo Studio",
      text: "I've lived in Japan for 22 years and can help plan your Japan trip down to the exact cafes and sights, and I can help plan for solo trips & families & friend groups.",
    },
  },
];

interface Person {
  name: string;
  title: string;
  text: string;
}

const initials = (name: string) =>
  name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");

/**
 * One card, with the hole the string is knotted through.
 *
 * The hole has to sit on whichever edge faces the partner card, and that edge
 * changes with the layout: bottom/top while the pair is stacked, right/left
 * once it goes side by side. Both are rendered and the breakpoint picks one.
 */
function Card({
  person,
  kind,
  position,
}: {
  person: Person;
  kind: "Dreamer" | "Giver";
  /** Upper card in the stack (and left when side by side), or lower/right. */
  position: "first" | "second";
}) {
  const hole =
    "absolute h-2.5 w-2.5 rounded-full border border-border-strong bg-background";

  return (
    <article className="relative flex-1 rounded-lg border border-border bg-surface p-5 shadow-[var(--card-shadow)] min-[900px]:px-7">
      {/* Stacked: the hole faces the card above or below. */}
      <span
        aria-hidden="true"
        className={`${hole} left-1/2 -translate-x-1/2 min-[900px]:hidden ${
          position === "first" ? "-bottom-1.5" : "-top-1.5"
        }`}
      />
      {/* Side by side: the hole faces the card beside it. */}
      <span
        aria-hidden="true"
        className={`${hole} top-1/2 hidden -translate-y-1/2 min-[900px]:block ${
          position === "first" ? "-right-1.5" : "-left-1.5"
        }`}
      />

      <div className="mb-3 flex items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[13px] font-bold text-primary">
          {initials(person.name)}
        </span>
        <div className="min-w-0">
          <p className="truncate text-[15px] font-bold leading-tight text-heading">
            {person.name}
          </p>
          <p className="truncate text-[12px] text-text-faint">{person.title}</p>
        </div>
      </div>

      <p
        className={`mb-2 inline-flex rounded-pill px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.14em] ${
          kind === "Dreamer"
            ? "bg-primary/10 text-primary"
            : "bg-accent-bg text-accent"
        }`}
      >
        {kind}
      </p>

      <p className="text-[14px] leading-[1.6] text-text-dim">{person.text}</p>
    </article>
  );
}

/**
 * The rope tying a pair together.
 *
 * Drawn in three passes so it reads as cord rather than a line: a dark casing
 * for depth, the body over it, then short diagonal ribs along the same path
 * that give the twist of a real twisted cord. Each end is a tied knot, a loop
 * crossing itself with a short tail, sitting over the hole punched in the card.
 *
 * The curve keeps its slack from round 2. A taut straight rope reads as a
 * diagram connector, and the point here is that someone tied these by hand.
 */

/** One tied knot: a loop crossing itself, with the tail leaving the hole. */
function Knot({ x, y, scale = 1 }: { x: number; y: number; scale?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      {/* The loop, left open at the bottom where the ends cross through it. */}
      <path
        d="M-9 2 A 9 8 0 1 1 9 2"
        fill="none"
        stroke={ROPE_DARK}
        strokeWidth="8"
        strokeLinecap="round"
      />
      <path
        d="M-9 2 A 9 8 0 1 1 9 2"
        fill="none"
        stroke={ROPE}
        strokeWidth="6"
        strokeLinecap="round"
      />
      <path
        d="M-9 2 A 9 8 0 1 1 9 2"
        fill="none"
        stroke={ROPE_LIGHT}
        strokeWidth="6"
        strokeLinecap="round"
        strokeDasharray="2 5.5"
      />
      {/* The two ends crossing under the loop: what makes it a knot. */}
      <path
        d="M-9 2 C -4 9, 4 9, 9 2"
        fill="none"
        stroke={ROPE_DARK}
        strokeWidth="8"
        strokeLinecap="round"
      />
      <path
        d="M-9 2 C -4 9, 4 9, 9 2"
        fill="none"
        stroke={ROPE}
        strokeWidth="6"
        strokeLinecap="round"
      />
      <path
        d="M-9 2 C -4 9, 4 9, 9 2"
        fill="none"
        stroke={ROPE_LIGHT}
        strokeWidth="6"
        strokeLinecap="round"
        strokeDasharray="2 5.5"
      />
    </g>
  );
}

/** The three passes that make a plain path look like twisted cord. */
function Cord({ d }: { d: string }) {
  return (
    <>
      <path
        d={d}
        fill="none"
        stroke={ROPE_DARK}
        strokeWidth="7.5"
        strokeLinecap="round"
      />
      <path
        d={d}
        fill="none"
        stroke={ROPE}
        strokeWidth="5.5"
        strokeLinecap="round"
      />
      {/* The ribs: short light dashes along the body, read as the twist. */}
      <path
        d={d}
        fill="none"
        stroke={ROPE_LIGHT}
        strokeWidth="5.5"
        strokeLinecap="round"
        strokeDasharray="1.8 5"
      />
    </>
  );
}

function Tether({ vertical = false }: { vertical?: boolean }) {
  if (vertical) {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 56 88"
        className="-my-3 h-[88px] w-14 shrink-0"
      >
        <Cord d="M28 14 C 10 32, 46 56, 28 74" />
        <Knot x={28} y={14} />
        <Knot x={28} y={74} />
      </svg>
    );
  }

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 128 72"
      className="-mx-3 h-[72px] w-32 shrink-0 self-center"
    >
      <Cord d="M18 36 C 44 60, 84 12, 110 36" />
      <Knot x={18} y={36} />
      <Knot x={110} y={36} />
    </svg>
  );
}

export function MatchedPairs(): React.ReactElement {
  return (
    <div className="flex flex-col gap-8">
      {PAIRS.map((pair) => (
        <section key={pair.category}>
          <p className="mt-2 mb-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-text-faint">
            {pair.category}
          </p>

          {/* Side by side from 900px, stacked and tied vertically below it. */}
          <div className="flex flex-col items-stretch min-[900px]:flex-row min-[900px]:items-center">
            <Card person={pair.dreamer} kind="Dreamer" position="first" />

            <div className="flex justify-center min-[900px]:hidden">
              <Tether vertical />
            </div>
            <div className="hidden min-[900px]:block">
              <Tether />
            </div>

            <Card person={pair.giver} kind="Giver" position="second" />
          </div>
        </section>
      ))}
    </div>
  );
}
