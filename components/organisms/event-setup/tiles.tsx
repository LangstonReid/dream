"use client";

/**
 * Zone C on the Overview: six tiles, each a door into one setup section.
 *
 * A tile summarises with three real values rather than a label, so an
 * organizer can tell at a glance whether a section needs them without opening
 * anything.
 */

import { Check, ChevronRight, ExternalLink } from "lucide-react";
import { useEffect, useState } from "react";
import { eventSetup as copy } from "@/lib/copy/event-setup";
import { useDemoMode } from "@/lib/organizer/demo-context";
import {
  type EventSetup,
  resolveRoles,
  type SetupSection,
  sectionComplete,
  sectionTodo,
  TYPE_NOUN,
  TYPEFACE_PAIRS,
  timeEstimate,
} from "@/lib/organizer/setup-defaults";
import { SECTIONS } from "./modal";

/** The three values each tile shows. Real data, never a description. */
function summaryFor(section: SetupSection, setup: EventSetup): string[] {
  const roles = resolveRoles(setup.words);
  switch (section) {
    case "details":
      return [
        `Your people are called "${TYPE_NOUN[setup.details.type]}"`,
        setup.details.isVirtual
          ? "Virtual event"
          : (setup.details.location ?? "No location set"),
        setup.details.capacity
          ? `Room for ${setup.details.capacity}`
          : "No capacity set",
      ];
    case "look":
      return [
        setup.look.primary,
        setup.look.logoUrl ? "Your logo" : "No logo yet",
        TYPEFACE_PAIRS.find((p) => p.id === setup.look.typefacePair)?.label ??
          "Brand pair",
      ];
    case "words": {
      const headline = [
        setup.words.welcome.headline.before ?? "You're",
        setup.words.welcome.headline.emphasis ?? "invited",
      ].join(" ");
      const custom = [
        setup.words.welcome.ledeOne,
        setup.words.welcome.ledeTwo,
        setup.words.welcome.cta,
        setup.words.welcome.footerLeft,
        setup.words.completion.headline,
        setup.words.completion.body,
      ].filter(Boolean).length;
      return [
        `"${headline}..."`,
        custom === 0
          ? "Our wording throughout"
          : `${custom} ${custom === 1 ? "sentence" : "sentences"} in your words`,
        `Roles: ${roles.maker} and ${roles.catcher}`,
      ];
    }
    case "questions": {
      const minutes = timeEstimate(setup.questions);
      return [
        setup.questions.givesRequested === 0
          ? `Asks for ${setup.questions.dreamsRequested} dreams, no gives`
          : `Asks for ${setup.questions.dreamsRequested} dreams and ${setup.questions.givesRequested} gives`,
        setup.questions.fields.phone === "hidden"
          ? "No phone number"
          : `Phone ${setup.questions.fields.phone}`,
        `Takes about ${minutes} ${minutes === 1 ? "minute" : "minutes"}`,
      ];
    }
    case "categories":
      return [
        `${setup.categories.showing.length} Dream and ${setup.categories.giveShowing.length} Give chips`,
        setup.categories.freeWrite.enabled ? "Own words allowed" : "Chips only",
        `${[...setup.categories.showing, ...setup.categories.giveShowing].filter((c) => c.labelOverride).length} renamed`,
      ];
    case "matching":
      return [
        `${setup.matching.strictness[0].toUpperCase()}${setup.matching.strictness.slice(1)} matching`,
        setup.matching.autoNotify
          ? "Attendees told when you accept"
          : "You send the introductions",
      ];
  }
}

export function EventSetupTiles({
  setup,
  onOpen,
  portalUrl,
  /** The section saved most recently, so its tile can flash a check. */
  justSaved,
}: {
  setup: EventSetup;
  onOpen: (section: SetupSection) => void;
  portalUrl: string;
  justSaved: number;
}): React.ReactElement {
  const [flash, setFlash] = useState(false);
  const demo = useDemoMode();

  useEffect(() => {
    if (justSaved === 0) return;
    setFlash(true);
    const timer = setTimeout(() => setFlash(false), 10_000);
    return () => clearTimeout(timer);
  }, [justSaved]);

  const complete = SECTIONS.filter((s) => sectionComplete(s.id, setup)).length;

  return (
    <section className="rounded-lg border border-border bg-surface p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
          <h2 className="text-[15px] font-bold text-heading">Event setup</h2>
          <span
            title={copy.preview_badge_tooltip}
            className="rounded-full bg-surface-3 px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.06em] text-muted-foreground"
          >
            {copy.preview_badge}
          </span>
          <span className="text-[12px] text-muted-foreground">
            {complete} of {SECTIONS.length} complete
          </span>
          <span className="h-1 w-24 overflow-hidden rounded-full bg-surface-3">
            <span
              className="block h-full rounded-full bg-primary transition-[width] duration-500 motion-reduce:transition-none"
              style={{ width: `${(complete / SECTIONS.length) * 100}%` }}
            />
          </span>
        </div>
        {demo ? null : (
          <a
            href={portalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-sm px-2.5 py-1.5 text-[12px] font-semibold text-muted-foreground transition-colors hover:bg-hover hover:text-foreground"
          >
            <ExternalLink size={13} />
            Preview as attendee
          </a>
        )}
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {SECTIONS.map((item) => {
          const done = sectionComplete(item.id, setup);
          const todo = sectionTodo(item.id, setup);
          const values = summaryFor(item.id, setup);
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onOpen(item.id)}
              className="group relative flex min-h-[92px] min-w-0 flex-col overflow-hidden rounded-sm border border-border p-4 text-left transition-all hover:-translate-y-px hover:border-primary hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--org-accent,var(--primary))] motion-reduce:hover:translate-y-0"
            >
              <span className="flex items-start justify-between gap-2">
                <span className="text-[13px] font-medium text-foreground">
                  {item.title}
                </span>
                {flash ? (
                  <Check size={12} className="shrink-0 text-primary" />
                ) : (
                  <span
                    title={todo ?? "Nothing left to fill in"}
                    className={[
                      "mt-1 h-1.5 w-1.5 shrink-0 rounded-full",
                      done ? "bg-primary" : "bg-warning-fg",
                    ].join(" ")}
                  >
                    <span className="sr-only">
                      {todo ?? "Nothing left to fill in"}
                    </span>
                  </span>
                )}
              </span>

              <span className="mt-1.5 flex min-w-0 flex-wrap items-center gap-x-1.5 text-[12px] leading-snug text-muted-foreground">
                {values.map((value, i) => (
                  <span
                    key={value}
                    className="flex min-w-0 max-w-full items-center gap-1.5"
                  >
                    {i > 0 && <span className="text-text-faint">&middot;</span>}
                    {item.id === "look" && i === 0 ? (
                      <span className="flex items-center gap-1">
                        <span
                          className="h-3 w-3 rounded-full border border-border"
                          style={{ backgroundColor: value }}
                        />
                        <span className="font-mono text-[11px]">{value}</span>
                      </span>
                    ) : (
                      <span className="truncate">{value}</span>
                    )}
                  </span>
                ))}
              </span>

              <span className="mt-auto flex items-center justify-between gap-2 pt-2">
                {todo ? (
                  <span className="truncate text-[11px] font-medium text-warning-fg">
                    {todo}
                  </span>
                ) : (
                  <span />
                )}
                {/* Always visible, so a card reads as a door rather than a
                    panel that happens to respond to a click. */}
                <span className="flex shrink-0 items-center gap-0.5 text-[11px] font-semibold text-muted-foreground transition-colors group-hover:text-primary group-focus-visible:text-primary">
                  Edit
                  <ChevronRight size={12} />
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
