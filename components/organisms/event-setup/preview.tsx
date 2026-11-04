"use client";

/**
 * The attendee preview.
 *
 * The point of the whole editor is seeing the change land, so this renders the
 * real attendee components with the draft config rather than a drawing of
 * them. The Welcome and Done screens are the real `Welcome` and `Success`;
 * the middle screens are composed from the same primitives the steps use
 * (`StepHeader`, the chip grid data, the field labels) because the real steps
 * own live draft state that a preview has no business driving.
 *
 * Non-interactive by design: the only controls are the screen selector and the
 * celebration replay, both of which live outside the frame.
 */

import { Monitor, RotateCcw, Smartphone } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { WhitelabelScope } from "@/components/atoms/whitelabel-scope/whitelabel-scope";
import { StepHeader } from "@/components/organisms/onboarding/fields";
import {
  EventIdentity,
  StepBar,
} from "@/components/organisms/onboarding/header";
import { Success } from "@/components/organisms/onboarding/success";
import { Welcome } from "@/components/organisms/onboarding/welcome";
import { eventSetup as copy } from "@/lib/copy/event-setup";
import { onboarding as onboardingCopy } from "@/lib/copy/onboarding";
import { flowSteps } from "@/lib/onboarding/event-config";
import { TRUST_LINE_SHORT } from "@/lib/onboarding/strings";
import {
  activeSteps,
  attendeeChipLabel,
  type EventSetup,
  resolveRoles,
  SHOWING_FIELD,
  TYPEFACE_PAIRS,
  timeEstimate,
  tokenValues,
} from "@/lib/organizer/setup-defaults";

/** A real desktop viewport, scaled to fit rather than redrawn smaller. */
const DESKTOP_W = 1024;
const DESKTOP_H = 700;

export type PreviewScreen =
  | "welcome"
  | "details"
  | "dreams"
  | "gives"
  | "review"
  | "done";

export const PREVIEW_SCREENS: Array<{ id: PreviewScreen; label: string }> = [
  { id: "welcome", label: "Welcome" },
  { id: "details", label: "Details" },
  { id: "dreams", label: "Dreams" },
  { id: "gives", label: "Gives" },
  { id: "review", label: "Review" },
  { id: "done", label: "Done" },
];

/** The element a focused control points at, so it can be outlined briefly. */
export type PreviewTarget =
  | "headline"
  | "lede"
  | "cta"
  | "footer"
  | "chips"
  | "suggestions"
  | "identity"
  | "optional"
  | "completion"
  | "match"
  | null;

const outlineClass = (active: boolean) =>
  active
    ? "rounded-sm outline outline-1 outline-offset-2 outline-primary transition-[outline-color] duration-300"
    : "outline outline-1 outline-offset-2 outline-transparent transition-[outline-color] duration-300";

// ─── Screens the real steps cannot lend us ─────────────────────────────────────

function DetailsScreen({
  setup,
  target,
}: {
  setup: EventSetup;
  target: PreviewTarget;
}): React.ReactElement {
  const { fields, optionalBlock } = setup.questions;
  const rows = [
    { label: "First name", placeholder: "First name", show: true },
    { label: "Last name", placeholder: "Last name", show: true },
    { label: "Email", placeholder: "you@company.com", show: true },
    {
      label: "Phone",
      placeholder: "(415) 555-0100",
      show: fields.phone !== "hidden",
      optional: fields.phone === "optional",
    },
    {
      label: "Personal link",
      placeholder: "linkedin.com/in/you",
      show: fields.personalLink !== "hidden",
      optional: fields.personalLink === "optional",
    },
  ].filter((row) => row.show);

  const optional = [
    optionalBlock.linkedin && "LinkedIn",
    optionalBlock.country && "Country",
    optionalBlock.instagram && "Instagram",
  ].filter(Boolean) as string[];

  return (
    <div>
      <StepHeader
        eyebrow="Step 1"
        title="First, who is joining?"
        subtitle="This is how the people you match with will reach you."
      />
      <div className={`space-y-3 ${outlineClass(target === "identity")}`}>
        {rows.map((row) => (
          <div key={row.label} className="block">
            <span className="text-[11px] font-bold uppercase tracking-wide text-text-faint">
              {row.label}
              {row.optional && (
                <span className="ml-1 font-normal normal-case text-text-faint">
                  optional
                </span>
              )}
            </span>
            <span className="mt-1 block rounded-sm border border-border bg-background px-3 py-2 text-[13px] text-text-faint">
              {row.placeholder}
            </span>
          </div>
        ))}
      </div>
      {fields.phone !== "hidden" && (
        <p className="mt-2 text-[11px] leading-snug text-text-faint">
          {TRUST_LINE_SHORT}
        </p>
      )}
      {optional.length > 0 && (
        <div
          className={`mt-4 rounded-lg border border-dashed border-border bg-surface-2/50 px-4 py-3 ${outlineClass(target === "optional")}`}
        >
          <p className="text-[12px] font-bold text-heading">
            Optional, but helps us match you better
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {optional.map((field) => (
              <span
                key={field}
                className="rounded-sm border border-border bg-background px-2 py-1 text-[11px] text-text-faint"
              >
                {field}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function EntryScreen({
  setup,
  side,
  target,
}: {
  setup: EventSetup;
  side: "dream" | "give";
  target: PreviewTarget;
}): React.ReactElement {
  const chips = setup.categories[SHOWING_FIELD[side]].map((entry) => ({
    key: entry.key,
    label: attendeeChipLabel(entry.key, side, entry.labelOverride),
    meaning: entry.meaningOverride?.trim() || null,
  }));

  const asked =
    side === "dream"
      ? setup.questions.dreamsRequested
      : setup.questions.givesRequested;
  // A row still being typed has no words yet and is not shown.
  const suggestedGives = setup.questions.suggestedGives.filter(
    (give) => give.text.trim().length > 0,
  );

  return (
    <div>
      <StepHeader
        eyebrow={side === "dream" ? "Step 2" : "Step 3"}
        title={
          side === "dream" ? "What do you most want?" : "What can you offer?"
        }
        subtitle=""
      />
      <p
        className="mb-3 text-[11px] font-bold uppercase tracking-[0.12em]"
        style={{ color: setup.look.secondary }}
      >
        {side === "dream" ? "Dream" : "Give"} 1 of {Math.max(asked, 1)}
      </p>

      {side === "give" && suggestedGives.length > 0 && (
        <div
          className={`mb-3 rounded-md border border-primary-tint-bd bg-primary-tint p-2.5 ${outlineClass(target === "suggestions")}`}
        >
          <p
            className="text-[10px] font-bold uppercase tracking-[0.12em]"
            style={{ color: setup.look.secondary }}
          >
            {setup.details.hostName?.trim()
              ? copy.suggested_gives.preview_host.replace(
                  "{host}",
                  setup.details.hostName.trim(),
                )
              : copy.suggested_gives.preview_host_fallback}
          </p>
          <ul className="mt-1.5 space-y-1.5">
            {suggestedGives.map((give) => (
              <li
                key={`${give.category}-${give.text}`}
                className="rounded-sm border border-border bg-surface px-2 py-1.5 text-[12px] leading-snug text-foreground"
              >
                {give.text}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* The chip grid, reflowing as the organizer drags the category board. */}
      <div
        className={`flex flex-wrap gap-1.5 ${outlineClass(target === "chips")}`}
      >
        {chips.map((chip, i) => (
          <span
            key={chip.key}
            className={[
              "rounded-full border px-2.5 py-1 text-[12px] transition-all duration-200",
              i === 0
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-surface text-foreground",
            ].join(" ")}
          >
            {chip.label}
          </span>
        ))}
      </div>

      {setup.categories.freeWrite.enabled && (
        <p className="mt-3 text-[12px] text-primary underline underline-offset-4">
          Or just say it in your own words.
        </p>
      )}
    </div>
  );
}

function ReviewScreen({ setup }: { setup: EventSetup }): React.ReactElement {
  return (
    <div>
      <StepHeader
        eyebrow="Last step"
        title="Does this look right?"
        subtitle="Nothing has been saved yet."
      />
      {[
        { title: "Your details", body: "Name, email, and how to reach you." },
        {
          title: "What you dream of",
          body: `${setup.questions.dreamsRequested} shared.`,
        },
        ...(setup.questions.givesRequested > 0
          ? [
              {
                title: "What you can offer",
                body: `${setup.questions.givesRequested} shared.`,
              },
            ]
          : []),
      ].map((block) => (
        <div
          key={block.title}
          className="mb-2.5 rounded-lg border border-border bg-surface px-3 py-2.5"
        >
          <p className="text-[13px] font-bold text-heading">{block.title}</p>
          <p className="text-[12px] text-text-dim">{block.body}</p>
        </div>
      ))}
    </div>
  );
}

/** Matching has nothing in onboarding to show, so it shows a match card. */
function MatchScreen({ setup }: { setup: EventSetup }): React.ReactElement {
  const roles = resolveRoles(setup.words);
  return (
    <div className="px-1">
      <div className="rounded-lg border border-border bg-surface p-4">
        <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-primary">
          This is your match
        </p>
        <p className="mt-2 text-[13px] font-bold leading-snug text-foreground">
          "I can introduce you to three hospital system CIOs piloting remote
          monitoring."
        </p>
        <p className="mt-2 border-t border-border pt-2 text-[12px] leading-snug text-text-dim">
          You are the {roles.catcherLower} in this match.
        </p>
        <span className="mt-3 inline-flex rounded-sm bg-primary px-3 py-1.5 text-[12px] font-bold text-primary-foreground">
          Message Daniel
        </span>
      </div>
      {setup.matching.allowDecline && (
        <p className="mt-2 text-center text-[11px] text-text-faint">
          Not a fit? You can decline.
        </p>
      )}
    </div>
  );
}

// ─── Frame ─────────────────────────────────────────────────────────────────────

export function SetupPreview({
  setup,
  screen,
  onScreen,
  target,
  desktop,
  onDesktop,
  replayKey,
  onReplay,
  showMatchCard,
}: {
  setup: EventSetup;
  screen: PreviewScreen;
  onScreen: (screen: PreviewScreen, via: "auto" | "manual") => void;
  target: PreviewTarget;
  desktop: boolean;
  onDesktop: (desktop: boolean) => void;
  replayKey: number;
  onReplay: () => void;
  /** Matching has no onboarding screen, so it borrows the match card. */
  showMatchCard: boolean;
}): React.ReactElement {
  const scrollRef = useRef<HTMLDivElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const [hostWidth, setHostWidth] = useState(0);

  // The desktop frame scales to whatever the column can give it.
  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;
    const observer = new ResizeObserver(() => setHostWidth(el.clientWidth));
    observer.observe(el);
    setHostWidth(el.clientWidth);
    return () => observer.disconnect();
  }, []);
  const desktopScale = hostWidth > 0 ? hostWidth / DESKTOP_W : 0.35;
  const pair =
    TYPEFACE_PAIRS.find((p) => p.id === setup.look.typefacePair) ??
    TYPEFACE_PAIRS[0];
  const tokens = tokenValues(setup);
  const minutes = timeEstimate(setup.questions);

  // A screen change starts at the top; the organizer is looking for what they
  // just changed, not where they last scrolled.
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 });
  }, []);

  const steps = activeSteps(setup.questions);
  // Where the real flow's progress strip would be on this screen.
  const flow = flowSteps(setup.questions);
  const flowStep = (
    {
      details: "identity",
      dreams: "dreams",
      gives: "gives",
      review: "review",
    } as const
  )[screen as "details" | "dreams" | "gives" | "review"];
  const progress =
    screen === "welcome"
      ? { step: 1, total: flow.length, label: onboardingCopy.flow.invitation }
      : screen === "done"
        ? { step: flow.length, total: flow.length, label: undefined }
        : {
            step: Math.max(1, flow.indexOf(flowStep) + 1),
            total: flow.length,
            label: undefined,
          };
  const givesOff = setup.questions.givesRequested === 0;
  /** Welcome and Done are whole pages; the rest are cards inside one. */
  const ownsLayout =
    !showMatchCard && (screen === "welcome" || screen === "done");

  const body = showMatchCard ? (
    <MatchScreen setup={setup} />
  ) : screen === "welcome" ? (
    <Welcome
      eventName={setup.details.name}
      replyLink={setup.details.replyLink}
      words={setup.words}
      tokens={tokens}
      minutes={minutes}
      embedded
      onJoin={() => {}}
      onReplyClick={() => {}}
    />
  ) : screen === "done" ? (
    <Success
      firstName="Priya"
      words={setup.words}
      tokens={tokens}
      celebration={setup.look.celebration}
      primary={setup.look.primary}
      secondary={setup.look.secondary}
      replayKey={replayKey}
      embedded
      onContinue={() => {}}
    />
  ) : screen === "details" ? (
    <DetailsScreen setup={setup} target={target} />
  ) : screen === "dreams" ? (
    <EntryScreen setup={setup} side="dream" target={target} />
  ) : screen === "gives" ? (
    givesOff ? (
      <p className="px-4 py-10 text-center text-[13px] leading-relaxed text-text-faint">
        Gives are turned off for this event, so attendees never see this step.
      </p>
    ) : (
      <EntryScreen setup={setup} side="give" target={target} />
    )
  ) : (
    <ReviewScreen setup={setup} />
  );

  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      <div
        ref={hostRef}
        className="flex min-h-0 flex-1 items-start justify-center overflow-hidden"
        style={
          desktop
            ? { maxHeight: Math.round(DESKTOP_H * desktopScale) }
            : undefined
        }
      >
        {/*
          The device. On the desktop toggle this is a real 1024px frame scaled
          to fill the column, not a small drawing of one: it was a flex child
          without shrink-0, so it was squeezed to the column width and *then*
          scaled again, landing at 129px.
        */}
        <div
          className={[
            "relative shrink-0 overflow-hidden border-border bg-background shadow-lg",
            desktop
              ? "origin-top rounded-lg border"
              : "h-full max-h-[600px] w-[320px] rounded-[28px] border-[6px]",
          ].join(" ")}
          style={
            desktop
              ? {
                  width: DESKTOP_W,
                  height: DESKTOP_H,
                  transform: `scale(${desktopScale})`,
                  fontFamily: pair.body,
                }
              : { fontFamily: pair.body }
          }
        >
          <WhitelabelScope
            accentColor={setup.look.primary}
            secondaryColor={setup.look.secondary}
            typeface={{ display: pair.display, body: pair.body }}
            className="h-full"
          >
            <div
              className={setup.look.theme === "dark" ? "dark h-full" : "h-full"}
            >
              <div
                ref={scrollRef}
                className="h-full overflow-y-auto bg-background"
              >
                {/* The same header the attendee gets: whose room it is, and where
                    they are in the steps. */}
                <div className="border-b border-border bg-surface/95">
                  <div className="px-4 py-2.5">
                    <EventIdentity
                      compact
                      eventName={setup.details.name}
                      subname={setup.details.subname}
                      logoUrl={setup.look.logoUrl}
                    />
                  </div>
                  {!showMatchCard && (
                    <StepBar
                      compact
                      step={progress.step}
                      totalSteps={progress.total}
                      barLabel={progress.label}
                    />
                  )}
                </div>

                {/*
                  The real Welcome and Success bring their own page padding and
                  are sized for a full viewport, so inside a 320px frame they
                  get the type scaled down and no second layer of padding. The
                  composed screens are built for this width already.
                */}
                <div
                  className={[
                    ownsLayout
                      ? "[&_h1]:!text-[30px] [&_h1]:!leading-[1.1] [&_p]:!text-[13px] [&_footer]:!text-[11px] [&_button]:!text-[14px] [&_button]:!px-5 [&_button]:!py-2.5 [&_button]:!min-h-10"
                      : "px-4 py-4",
                    "[&_h2]:!text-[20px]",
                  ].join(" ")}
                  style={{ fontFamily: pair.body }}
                >
                  {body}
                </div>
              </div>
            </div>
          </WhitelabelScope>
        </div>
      </div>

      {/* Controls sit outside the frame: the preview itself is not clickable. */}
      <div className="shrink-0 space-y-2">
        <div
          className={[
            "flex flex-wrap justify-center gap-1",
            showMatchCard ? "hidden" : "",
          ].join(" ")}
        >
          {PREVIEW_SCREENS.filter((s) => !(s.id === "gives" && givesOff)).map(
            (option) => (
              <button
                key={option.id}
                type="button"
                onClick={() => onScreen(option.id, "manual")}
                aria-pressed={screen === option.id && !showMatchCard}
                className={[
                  "rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors",
                  screen === option.id && !showMatchCard
                    ? "bg-primary text-primary-foreground"
                    : "bg-surface-2 text-muted-foreground hover:text-foreground",
                ].join(" ")}
              >
                {option.label}
              </button>
            ),
          )}
        </div>

        <div className="flex items-center justify-center gap-2">
          <div className="inline-flex rounded-sm border border-border bg-surface-2 p-0.5">
            <button
              type="button"
              onClick={() => onDesktop(false)}
              aria-label="Phone preview"
              aria-pressed={!desktop}
              className={`rounded-[3px] p-1 ${!desktop ? "bg-surface text-foreground shadow-sm" : "text-muted-foreground"}`}
            >
              <Smartphone size={13} />
            </button>
            <button
              type="button"
              onClick={() => onDesktop(true)}
              aria-label="Desktop preview"
              aria-pressed={desktop}
              className={`rounded-[3px] p-1 ${desktop ? "bg-surface text-foreground shadow-sm" : "text-muted-foreground"}`}
            >
              <Monitor size={13} />
            </button>
          </div>

          {screen === "done" && !showMatchCard && (
            <button
              type="button"
              onClick={onReplay}
              className="inline-flex items-center gap-1 rounded-sm border border-border px-2 py-1 text-[11px] font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              <RotateCcw size={11} />
              Play again
            </button>
          )}
        </div>

        <p className="text-center text-[11px] text-text-faint">
          {showMatchCard
            ? "Preview shows a sample match."
            : `${steps.length} screens, about ${minutes} ${minutes === 1 ? "minute" : "minutes"}.`}
        </p>
      </div>
    </div>
  );
}
