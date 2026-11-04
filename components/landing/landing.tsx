/**
 * The public page at dream.inc.
 *
 * Two screens, and they answer four questions in order: what is this, how
 * does it work, which door is mine, where do I sign in.
 *
 * Screen one is a dark stage. It makes the claim once, then hands the visitor
 * the product: a card where they pick a dream and watch the engine find the
 * give that answers it. Anyone who does that has understood Dream, and
 * nothing below the fold has to rescue the page.
 *
 * Screen two is paper. It confirms what just happened in three steps, then
 * routes: one door for organizers, one for attendees, identical in every way
 * except the words. There is no third screen, and nothing new is introduced
 * after the doors.
 *
 * This file is a server component. Only the nav, the hero card and the
 * tracked links ship JavaScript.
 */

import Link from "next/link";

import { DEMO, DOORS, FOOTER, HERO, HOW, ROUTES } from "@/lib/copy/landing";
import { AskFrame, IntroduceFrame, MatchFrame } from "./frames";
import { Nav } from "./nav";
import { OrganizerDemoButton } from "./organizer-demo-button";
import { TransactionCard } from "./transaction-card";
import {
  btnGhost,
  btnPrimary,
  btnStageGhost,
  btnStagePrimary,
  caption,
  column,
} from "./ui";

export function Landing(): React.ReactElement {
  return (
    <div className="lp min-h-screen">
      <Nav />
      <main>
        <Stage />
        <Card />
        <Steps />
        <Doors />
      </main>
      <Footer />
    </div>
  );
}

// ─── Screen one: the stage ────────────────────────────────────────────────────

function Stage(): React.ReactElement {
  return (
    <section
      id="lp-stage"
      className="lp-stage lp-on-dark relative -mt-16 overflow-hidden pt-16"
    >
      {/* The one gradient on the page, behind where the card will sit. */}
      <div
        aria-hidden="true"
        className="lp-aura pointer-events-none absolute inset-x-0 bottom-[-12rem] h-[34rem]"
      />
      <div
        className={`${column} relative flex flex-col items-center pt-10 pb-[8.5rem] text-center md:pt-24 md:pb-[15rem]`}
      >
        <p className={`${caption} text-[var(--lp-stage-mute)]`}>
          {HERO.eyebrow}
        </p>
        <h1 className="mt-5 max-w-[16ch] font-heading text-lp-display-m text-balance text-[var(--lp-stage-ink)] md:text-lp-display">
          {HERO.headline}
        </h1>
        <p className="mt-6 max-w-[62ch] text-lp-sub text-[var(--lp-stage-body)]">
          {HERO.subhead}
        </p>

        <div className="mt-9 flex flex-wrap justify-center gap-3">
          <Link href={ROUTES.start} className={btnStagePrimary}>
            {HERO.primary}
          </Link>
          <a href={`#${HOW.id}`} className={btnStageGhost}>
            {HERO.secondary}
          </a>
        </div>

        {/* The sign-in question, answered before the doors. */}
        <p className="mt-6 text-lp-body-sm text-[var(--lp-stage-mute)]">
          {HERO.meta.organizer}{" "}
          <MetaLink href={ROUTES.signInOrganizer}>{HERO.meta.link}</MetaLink>{" "}
          {HERO.meta.attendee}{" "}
          <MetaLink href={ROUTES.signInAttendee}>{HERO.meta.link}</MetaLink>
        </p>
      </div>
    </section>
  );
}

function MetaLink({
  href,
  children,
}: {
  href: string;
  children: React.ReactNode;
}): React.ReactElement {
  return (
    <Link
      href={href}
      className="rounded-sm text-[var(--lp-stage-ink)] underline decoration-[var(--lp-stage-line)] underline-offset-4 transition-colors duration-150 hover:decoration-[var(--lp-stage-ink)]"
    >
      {children}
    </Link>
  );
}

/**
 * The card straddles the two surfaces: a paper object resting on the stage.
 * That is the page's one designed overlap, and the reason it is the only
 * thing here that casts a shadow.
 */
function Card(): React.ReactElement {
  return (
    <div className={`${column} relative z-10 -mt-[7rem] md:-mt-[13rem]`}>
      <TransactionCard />
    </div>
  );
}

// ─── Screen two: paper ────────────────────────────────────────────────────────

function Steps(): React.ReactElement {
  const frames = [
    <AskFrame key="a" />,
    <MatchFrame key="m" />,
    <IntroduceFrame key="i" />,
  ];
  return (
    <section id={HOW.id} className={`${column} scroll-mt-24 pt-14 md:pt-28`}>
      <h2 className="font-heading text-lp-heading-m text-lp-navy md:text-lp-heading">
        {HOW.heading}
      </h2>
      <ul className="mt-6 grid gap-4 md:mt-10 md:grid-cols-3 md:gap-5">
        {HOW.steps.map((step, i) => (
          <li
            key={step.caption}
            className="flex flex-col border border-lp-line bg-lp-card"
          >
            {/* The frame is a fixed window: its picture never sets the card's
                height, so the three cards stay the same shape. */}
            <div className="@container relative aspect-[16/10] border-b border-lp-line md:aspect-[4/3]">
              <div className="absolute inset-0">{frames[i]}</div>
            </div>
            <div className="flex flex-1 flex-col p-6">
              <p className={`${caption} text-lp-ink-muted`}>{step.caption}</p>
              <h3 className="mt-2 text-lp-heading-sm font-semibold text-lp-navy">
                {step.heading}
              </h3>
              <p className="mt-2 text-lp-body text-lp-ink-body">{step.line}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Doors(): React.ReactElement {
  return (
    <section className={`${column} pt-14 pb-16 md:pt-28 md:pb-28`}>
      <h2 className="font-heading text-lp-heading-m text-lp-navy md:text-lp-heading">
        {DOORS.heading}
      </h2>
      <div className="mt-8 grid gap-4 md:mt-10 md:grid-cols-2 md:gap-5">
        <Door door={DOORS.organizer} />
        <Door door={DOORS.attendee} />
      </div>
    </section>
  );
}

function Door({
  door,
}: {
  door: typeof DOORS.organizer | typeof DOORS.attendee;
}): React.ReactElement {
  const demoHref =
    DEMO.enabled && door.id === "attendees" ? DEMO.attendeeHref : null;
  const organizerDemo = DEMO.enabled && door.id === "organizers";
  return (
    <section
      id={door.id}
      className="flex scroll-mt-24 flex-col border border-lp-line border-t-4 border-t-lp-primary bg-lp-card p-6 md:p-8"
    >
      <p className={`${caption} text-lp-ink-muted`}>{door.eyebrow}</p>
      <h3 className="mt-2 text-lp-heading-sm font-semibold text-lp-navy">
        {door.heading}
      </h3>
      <ul className="mt-5 flex-1">
        {door.lines.map((line, i) => (
          <li
            key={line}
            className={`py-3.5 text-lp-body text-lp-ink-body ${i === 0 ? "" : "border-t border-lp-line"}`}
          >
            {line}
          </li>
        ))}
      </ul>
      <div className="mt-6 flex flex-wrap gap-3">
        <Link href={door.primary.href} className={btnPrimary}>
          {door.primary.label}
        </Link>
        <Link href={door.secondary.href} className={btnGhost}>
          {door.secondary.label}
        </Link>
        {organizerDemo ? (
          <OrganizerDemoButton
            label={DEMO.label}
            className={`${btnGhost} border border-lp-primary`}
          />
        ) : demoHref ? (
          <Link
            href={demoHref}
            className={`${btnGhost} border border-lp-primary`}
          >
            {DEMO.label}
          </Link>
        ) : (
          <button
            type="button"
            disabled
            className={`${btnGhost} border border-lp-primary disabled:cursor-not-allowed disabled:opacity-50`}
          >
            {DEMO.label}
          </button>
        )}
      </div>
    </section>
  );
}

function Footer(): React.ReactElement {
  const link =
    "rounded-sm text-lp-ink-muted underline-offset-4 transition-colors duration-150 hover:text-lp-ink hover:underline";
  return (
    <footer className="border-t border-lp-line">
      <div
        className={`${column} flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-7 text-lp-caption`}
      >
        <p className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <a href={`mailto:${FOOTER.email}`} className={link}>
            {FOOTER.email}
          </a>
          <Link href={ROUTES.privacy} className={link}>
            {FOOTER.privacy}
          </Link>
          <Link href={ROUTES.signIn} className={link}>
            {FOOTER.admin}
          </Link>
        </p>
        <p className="text-lp-ink-muted">{FOOTER.copyright}</p>
      </div>
    </footer>
  );
}
