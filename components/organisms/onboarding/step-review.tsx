"use client";

/**
 * The last step: review and finish.
 *
 * Entries are read back in the second person, from an authored `secondPerson`
 * string per template. Each dream carries the done-when the classifier
 * inferred, kept with one tap or edited in place, so nothing left the form for
 * the attendee to fill but nothing reaches the matcher missing either.
 *
 * The stranger test sits above the entries, where it is read before them.
 */

import { useEffect, useState } from "react";

import { track } from "@/lib/onboarding/analytics";
import { chipForCategory } from "@/lib/onboarding/chip-tree";
import { countryNameFor } from "@/lib/onboarding/countries";
import { inferByWhen, inferDoneWhen } from "@/lib/onboarding/infer";
import { displayLink, linkHref } from "@/lib/onboarding/link";
import {
  customTemplate,
  renderSentence,
  resolveTemplate,
} from "@/lib/onboarding/templates";
import {
  BY_WHEN_OPTIONS,
  type ByWhen,
  type DraftEntry,
  type Side,
} from "@/lib/onboarding/types";
import { useOnboarding } from "./config";
import { StepHeader } from "./fields";
import type { EditTarget } from "./review-edit-modal";
import type { Identity, OnboardingDraft } from "./types";

const templateFor = (side: Side, entry: DraftEntry) =>
  entry.enteredAsCustom
    ? customTemplate(side)
    : resolveTemplate(side, entry.category, entry.subTemplate);

/**
 * The entry read back as "You want ...", from the authored string.
 *
 * A free-written entry has no template to read back, so it is shown as the
 * attendee wrote it, in quotes. Rewriting someone's own sentence into the
 * second person would put words in their mouth.
 */
function readBack(side: Side, entry: DraftEntry): string {
  if (entry.freeText?.trim()) return `"${entry.freeText.trim()}"`;
  const template = templateFor(side, entry);
  return renderSentence(
    { ...template, sentence: template.secondPerson },
    entry.slots,
  );
}

function EditLink({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="text-[13px] font-bold text-primary transition hover:opacity-80 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
    >
      Edit
    </button>
  );
}

function Block({
  title,
  onEdit,
  children,
}: {
  title: string;
  onEdit: () => void;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-lg border border-border bg-surface p-6">
      <div className="mb-4 flex items-center justify-between gap-3 border-b border-border pb-3">
        <h3 className="text-[16px] font-bold text-heading">{title}</h3>
        <EditLink onClick={onEdit} />
      </div>
      {children}
    </section>
  );
}

/** One dream's inferred done-when, kept with a tap or edited in place. */
function DoneWhenLine({
  entry,
  index,
  eventId,
  onChange,
}: {
  entry: DraftEntry;
  index: number;
  eventId: string;
  onChange: (index: number, value: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [kept, setKept] = useState(false);
  const value = entry.doneWhen;

  if (editing) {
    return (
      <input
        // biome-ignore lint/a11y/noAutofocus: opened by an explicit tap on this line
        autoFocus
        value={value}
        onChange={(e) => onChange(index, e.target.value)}
        onBlur={() => {
          setEditing(false);
          setKept(true);
          track("onboarding.done_when_confirmed", eventId, { edited: true });
        }}
        className="mt-1.5 w-full rounded-sm border border-primary bg-background px-2.5 py-1.5 text-[13px] text-foreground focus:outline-none"
      />
    );
  }

  return (
    <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px]">
      <button
        type="button"
        onClick={() => setEditing(true)}
        className={`underline underline-offset-4 transition hover:text-foreground ${
          kept ? "text-foreground" : "text-text-faint"
        }`}
      >
        Done when: {value}
      </button>
      {!kept && (
        <button
          type="button"
          onClick={() => {
            setKept(true);
            track("onboarding.done_when_confirmed", eventId, { edited: false });
          }}
          className="rounded-pill border border-border px-2 py-0.5 font-bold text-primary transition hover:border-primary"
        >
          Right
        </button>
      )}
    </p>
  );
}

function EntryList({
  side,
  entries,
  eventId,
  onDoneWhen,
}: {
  side: Side;
  entries: DraftEntry[];
  eventId: string;
  onDoneWhen?: (index: number, value: string) => void;
}) {
  return (
    <ol className="flex flex-col gap-5">
      {entries.map((entry, index) => {
        const chip = entry.category
          ? chipForCategory(side, entry.category)
          : undefined;
        const byWhen = BY_WHEN_OPTIONS.find((o) => o.key === entry.byWhen);

        return (
          <li
            // biome-ignore lint/suspicious/noArrayIndexKey: fixed-length list, order never changes
            key={index}
            className="flex gap-3"
          >
            <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[12px] font-bold text-primary">
              {index + 1}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[15px] leading-[1.6] text-foreground">
                {readBack(side, entry)}
              </p>

              <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-text-faint">
                {chip && (
                  <span className="font-bold uppercase tracking-wide">
                    {chip.label}
                  </span>
                )}
                {entry.enteredAsCustom && <span>your own words</span>}
                {byWhen && <span>{byWhen.label}</span>}
              </div>

              {side === "dream" && onDoneWhen && (
                <DoneWhenLine
                  entry={entry}
                  index={index}
                  eventId={eventId}
                  onChange={onDoneWhen}
                />
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

export function StepReview({
  draft,
  phoneDisplay,
  eventId,
  onEdit,
  onDoneWhen,
  onByWhen,
  onIdentity,
  stepNumber,
  stepCount,
}: {
  stepNumber: number;
  stepCount: number;
  draft: OnboardingDraft;
  phoneDisplay: string;
  eventId: string;
  onEdit: (target: EditTarget) => void;
  onIdentity: (patch: Partial<Identity>) => void;
  onDoneWhen: (index: number, value: string) => void;
  onByWhen: (index: number, value: ByWhen) => void;
}) {
  const { identity, dreams, gives } = draft;
  const { config } = useOnboarding();

  // Every dream leaves this screen with both fields populated, whether or not
  // the attendee touches them.
  useEffect(() => {
    dreams.forEach((entry, index) => {
      if (!entry.doneWhen.trim()) onDoneWhen(index, inferDoneWhen(entry));
      if (!entry.byWhen) onByWhen(index, inferByWhen(entry));
    });
  }, [dreams, onDoneWhen, onByWhen]);

  const href = linkHref(identity.personalLink);
  // What the attendee filled in on the details step, read back. Only what the
  // event asked for, and only what is there: an empty optional field is not a
  // row of "Not set".
  const optionalRows: Array<[string, React.ReactNode]> = [];
  if (config.optional.linkedin && identity.linkedin.trim()) {
    optionalRows.push(["LinkedIn", displayLink(identity.linkedin.trim())]);
  }
  if (config.optional.instagram && identity.instagram.trim()) {
    optionalRows.push(["Instagram", `@${identity.instagram.trim()}`]);
  }
  const place = [identity.city.trim(), countryNameFor(identity.country)]
    .filter(Boolean)
    .join(", ");
  if (config.optional.country && place) optionalRows.push(["Where", place]);

  const rows: Array<[string, React.ReactNode]> = [
    ["Name", `${identity.firstName} ${identity.lastName}`.trim()],
    ["Email", identity.email],
    ...(config.phone === "hidden"
      ? []
      : ([["Phone", phoneDisplay || identity.phoneInput]] as Array<
          [string, React.ReactNode]
        >)),
    ...(config.personalLink === "hidden"
      ? []
      : ([
          [
            "Link",
            identity.personalLink ? (
              href ? (
                // A handle has no destination, so only a real URL becomes an anchor.
                // rel=noopener keeps onboarding out of the new tab's reach.
                <a
                  key="personal-link"
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium text-primary underline underline-offset-4 hover:text-heading"
                >
                  {displayLink(identity.personalLink)}
                </a>
              ) : (
                displayLink(identity.personalLink)
              )
            ) : (
              ""
            ),
          ],
        ] as Array<[string, React.ReactNode]>)),
    ...optionalRows,
  ];

  return (
    <div>
      <StepHeader
        eyebrow={`Step ${stepNumber} of ${stepCount}`}
        title="Does this look right?"
        subtitle="Nothing has been saved yet. Change anything you like, then finish."
      />

      <div className="flex flex-col gap-4">
        <Block title="Your details" onEdit={() => onEdit("identity")}>
          <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {rows.map(([label, value]) => (
              <div key={label}>
                <dt className="text-[12px] font-bold uppercase tracking-wide text-text-faint">
                  {label}
                </dt>
                <dd className="mt-1 break-words text-[15px] text-foreground">
                  {value || "Not set"}
                </dd>
              </div>
            ))}
          </dl>
        </Block>

        <p className="rounded-lg border-l-2 border-primary bg-primary/[0.05] px-5 py-4 text-[16px] font-bold leading-[1.55] text-heading">
          Ask yourself, &ldquo;Could a stranger act on each of these without
          asking you a question?&rdquo;
          <span className="mt-1 block text-[14px] font-normal text-text-dim">
            If not, go back and say the specific thing. That is the whole
            difference between a match and a missed one.
          </span>
        </p>

        <Block title="What you dream of" onEdit={() => onEdit("dreams")}>
          <EntryList
            side="dream"
            entries={dreams}
            eventId={eventId}
            onDoneWhen={onDoneWhen}
          />
        </Block>

        <Block title="What you can offer" onEdit={() => onEdit("gives")}>
          <EntryList side="give" entries={gives} eventId={eventId} />
        </Block>
      </div>
    </div>
  );
}
