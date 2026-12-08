"use client";

/**
 * The invite welcome page.
 *
 * The first thing a guest sees when they open an organizer's link, before
 * Step 1. It collects nothing and explains nothing about how the product
 * works: the steps do that. Its whole job is to make the invitation feel like
 * one, say in two sentences what is being asked, and get out of the way.
 *
 * Exactly one viewport tall on desktop, with the top bar and footer pinned and
 * the welcome block centred between them. The right column holds the harp,
 * a picture of what a room like this holds, sized so the page never scrolls.
 * Below 900px it becomes a single scrolling column and the harp is dropped,
 * per the welcome page's house rule; `HARP_ON_MOBILE` ships the stacked
 * version the harp brief describes, for when that rule changes.
 */

import { ArrowRight } from "lucide-react";
import { useEffect, useRef } from "react";

import { welcomeStrings } from "@/lib/onboarding/strings";
import type { SetupWords } from "@/lib/organizer/setup-defaults";
import { Harp, type HarpHandle } from "./harp";

/** Off: the welcome page shows no graphic on phones. See the file header. */
const HARP_ON_MOBILE = false;

export interface WelcomeProps {
  eventName: string;
  /** For the harp's analytics. The setup preview has none and shows no harp. */
  eventId?: string;
  /** Mailto or URL. Without it the footer's right item is hidden entirely. */
  replyLink: string | null;
  onJoin: () => void;
  onReplyClick: () => void;
  /** Organizer copy overrides. Omitted means the shipped wording. */
  words?: SetupWords;
  tokens?: Record<string, string>;
  minutes?: number;
  /** Set by the setup preview so the page can render inside a device frame. */
  embedded?: boolean;
}

export function Welcome({
  eventName,
  eventId,
  replyLink,
  onJoin,
  onReplyClick,
  words,
  tokens,
  minutes,
  embedded = false,
}: WelcomeProps): React.ReactElement {
  const copy = welcomeStrings({ eventName, words, tokens, minutes });
  const joinRef = useRef<HTMLButtonElement>(null);
  const harpRef = useRef<HarpHandle>(null);

  // The tab should read as the invitation, not as the app. A preview is not
  // the page, so it leaves the title alone.
  useEffect(() => {
    if (embedded) return;
    const previous = document.title;
    document.title = copy.title;
    return () => {
      document.title = previous;
    };
  }, [copy.title, embedded]);

  return (
    <div className="flex min-h-full flex-1 flex-col">
      <section
        className={[
          "flex flex-1 items-center",
          embedded
            ? "px-5 py-8"
            : "px-6 py-14 sm:px-10 min-[900px]:py-6 min-[900px]:pr-6 min-[900px]:pl-[72px]",
        ].join(" ")}
      >
        <div
          className={[
            "grid w-full grid-cols-1 items-center gap-12",
            // The harp's column is the wider one, and the gap is tight, so
            // the square can be as large as the height allows.
            embedded
              ? ""
              : "min-[900px]:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] min-[900px]:gap-6",
          ].join(" ")}
        >
          {/* ── Copy column ─────────────────────────────────────────────── */}
          <div className="ob-welcome max-w-[560px]">
            <h1 className="mb-6 font-heading text-[clamp(2.6rem,6vw,4.1rem)] font-bold leading-[1.05] tracking-tight text-heading">
              {copy.headlineLead}
              <span
                className={[
                  "text-primary",
                  copy.headlineItalic ? "italic" : "not-italic",
                ].join(" ")}
              >
                {copy.headlineEmphasis}
              </span>
              {copy.headlineTail}
            </h1>

            <p className="mb-9 max-w-[34ch] text-[17px] leading-[1.7] text-text-dim">
              {copy.ledeOneBefore}
              <strong className="font-bold italic text-foreground">
                {copy.ledeOneEventName}
              </strong>
              {copy.ledeOneAfter}{" "}
              <span className="font-bold text-foreground">{copy.ledeTwo}</span>
            </p>

            <div className="mb-8 flex flex-wrap items-center gap-x-6 gap-y-3">
              <button
                ref={joinRef}
                type="button"
                onClick={() => {
                  harpRef.current?.flush();
                  onJoin();
                }}
                className="inline-flex min-h-13 items-center justify-center gap-2 rounded-sm bg-primary px-8 py-4 text-[17px] font-bold text-primary-foreground shadow-sm transition hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary"
              >
                {copy.cta}
                <ArrowRight size={18} strokeWidth={2.2} aria-hidden="true" />
              </button>

              <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-text-faint">
                {copy.ctaMeta}
              </span>
            </div>

            <p className="max-w-[46ch] text-[13px] leading-[1.65] text-text-dim">
              {copy.trust}
            </p>
          </div>

          {/* ── Harp ────────────────────────────────────────────────────── */}
          {/* Capped by the viewport height so the page never scrolls, and
              right-aligned so it can never crowd the copy. */}
          {!embedded && eventId && (
            <div
              className={[
                "w-full justify-self-center max-w-[min(560px,100%)]",
                "min-[900px]:max-w-[min(820px,calc(100vh-300px))] min-[900px]:justify-self-end",
                HARP_ON_MOBILE ? "" : "hidden min-[900px]:block",
              ].join(" ")}
            >
              <Harp ref={harpRef} eventId={eventId} />
            </div>
          )}
        </div>
      </section>

      <footer
        className={[
          "flex shrink-0 flex-col gap-2 border-t border-border text-[13px] text-text-faint",
          embedded
            ? "px-5 py-3"
            : "px-6 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-10 lg:px-16 xl:px-24",
        ].join(" ")}
      >
        <p>{copy.footerLeft}</p>
        {replyLink && (
          <p>
            {copy.footerRightLead}
            <a
              href={replyLink}
              onClick={onReplyClick}
              className="font-bold text-primary underline-offset-4 transition hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              {copy.footerRightLink}
            </a>
          </p>
        )}
      </footer>
    </div>
  );
}
