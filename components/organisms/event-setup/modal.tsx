"use client";

/**
 * The event setup editor.
 *
 * A centered modal rather than a drawer, because the whole point of this
 * surface is watching the change land on the attendee's screen, and a drawer
 * cannot hold controls and a real phone-width preview side by side without
 * squeezing one of them.
 *
 * One draft covers all six sections, so switching sections never loses an
 * edit, and the draft is written to local storage so a refresh does not either.
 */

import { Clock, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { Button } from "@/components/atoms/button";
import { Tooltip } from "@/components/atoms/tooltip";
import { fill } from "@/lib/copy/account";
import { eventSetup as copy } from "@/lib/copy/event-setup";
import { trackOrg } from "@/lib/organizer/analytics";
import type { SaveResult } from "@/lib/organizer/customization-client";
import {
  defaultSetup,
  type EventSetup,
  type SetupSection,
  unknownTokens,
} from "@/lib/organizer/setup-defaults";
import {
  type PreviewScreen,
  type PreviewTarget,
  SetupPreview,
} from "./preview";
import { CategoriesSection } from "./sections/categories";
import { DetailsSection } from "./sections/details";
import { LookSection } from "./sections/look";
import { MatchingSection } from "./sections/matching";
import { QuestionsSection } from "./sections/questions";
import { WordsSection } from "./sections/words";

export const SECTIONS: Array<{
  id: SetupSection;
  title: string;
  description: string;
}> = (Object.keys(copy.sections) as SetupSection[]).map((id) => ({
  id,
  ...copy.sections[id],
}));

/** Which preview screen a section opens on. */
const SECTION_SCREEN: Record<SetupSection, PreviewScreen> = {
  details: "welcome",
  look: "welcome",
  words: "welcome",
  questions: "details",
  categories: "dreams",
  matching: "welcome",
};

const draftKey = (eventId: string) => `dream.setup.draft.${eventId}`;

/**
 * What goes into local storage. A logo is held as a base64 data URL, which can
 * run to over a megabyte and push the whole draft past the storage quota, so
 * the saved logo is stored in its place. A refresh keeps every other edit.
 */
function storableDraft(draft: EventSetup, saved: EventSetup): EventSetup {
  if (!draft.look.logoUrl?.startsWith("data:")) return draft;
  return { ...draft, look: { ...draft.look, logoUrl: saved.look.logoUrl } };
}

/** Field-level differences between two drafts, for the unsaved count. */
function countChanges(a: EventSetup, b: EventSetup): number {
  let changed = 0;
  for (const section of Object.keys(a) as Array<keyof EventSetup>) {
    if (section === "version") continue;
    const left = a[section] as unknown as Record<string, unknown>;
    const right = b[section] as unknown as Record<string, unknown>;
    for (const key of Object.keys(left)) {
      // Identical references are the common case and skip the stringify, which
      // matters when a field holds a logo as a data URL.
      if (left[key] === right[key]) continue;
      if (JSON.stringify(left[key]) !== JSON.stringify(right[key]))
        changed += 1;
    }
  }
  return changed;
}

/**
 * A draft saved before a field existed has no value for it, and a shallow merge
 * would let that gap replace the default. Every slice is merged field by field,
 * so a field added later falls back to its default.
 */
function restoreDraft(
  base: EventSetup,
  stored: Partial<EventSetup>,
): EventSetup {
  const merged: Record<string, unknown> = { ...base, ...stored };
  for (const [key, value] of Object.entries(base)) {
    if (typeof value !== "object" || value === null) continue;
    merged[key] = {
      ...value,
      ...(stored as Record<string, object | undefined>)[key],
    };
  }
  const draft = merged as unknown as EventSetup;
  return {
    ...draft,
    // Drafts from before every event asked for a Give may still hold zero.
    questions: {
      ...draft.questions,
      givesRequested: Math.max(1, draft.questions.givesRequested),
    },
  };
}

export function EventSetupModal({
  open,
  eventId,
  saved,
  initialSection,
  onClose,
  onSave,
  suggestionScores,
}: {
  open: boolean;
  eventId: string;
  /** The persisted setup. The draft starts here and Discard returns to it. */
  saved: EventSetup;
  initialSection: SetupSection;
  onClose: () => void;
  /**
   * Absent while nothing persists the setup. The modal then stays a preview:
   * no Save button that reports success, no draft cleared, no saved event.
   */
  onSave?: (next: EventSetup) => Promise<SaveResult>;
  suggestionScores: number[];
}): React.ReactElement | null {
  const [section, setSection] = useState<SetupSection>(initialSection);
  const [draft, setDraft] = useState<EventSetup>(saved);
  const [screen, setScreen] = useState<PreviewScreen>("welcome");
  const [target, setTarget] = useState<PreviewTarget>(null);
  const [desktop, setDesktop] = useState(false);
  const [replayKey, setReplayKey] = useState(0);
  const [confirm, setConfirm] = useState<"close" | "reset" | null>(null);
  const [savedFlash, setSavedFlash] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<{
    kind: "error" | "notice";
    text: string;
  } | null>(null);
  const targetTimer = useRef<number | null>(null);
  const controlsRef = useRef<HTMLDivElement>(null);

  // The restore effect below must run when the modal opens, not whenever the
  // parent hands back a new `saved` object after a save. Read it through a ref.
  const savedRef = useRef(saved);
  useEffect(() => {
    savedRef.current = saved;
  }, [saved]);

  const canSave = onSave !== undefined;
  const changes = useMemo(() => countChanges(saved, draft), [saved, draft]);
  const dirty = changes > 0;

  // Restore an interrupted edit. A refresh in the middle of a long setup pass
  // should not cost the organizer their work.
  useEffect(() => {
    if (!open) return;
    setSection(initialSection);
    setScreen(SECTION_SCREEN[initialSection]);
    setSaveMessage(null);
    const base = savedRef.current;
    try {
      const stored = window.localStorage.getItem(draftKey(eventId));
      setDraft(stored ? restoreDraft(base, JSON.parse(stored)) : base);
    } catch {
      setDraft(base);
    }
    trackOrg("setup.opened", { event_id: eventId, section: initialSection });
  }, [open, initialSection, eventId]);

  useEffect(() => {
    if (!open) return;
    try {
      if (dirty)
        window.localStorage.setItem(
          draftKey(eventId),
          JSON.stringify(storableDraft(draft, savedRef.current)),
        );
      else window.localStorage.removeItem(draftKey(eventId));
    } catch {
      // Blocked storage costs the organizer a refresh, never an edit.
    }
  }, [draft, dirty, eventId, open]);

  const requestClose = useCallback(() => {
    if (dirty) setConfirm("close");
    else onClose();
  }, [dirty, onClose]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") requestClose();
    };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [open, requestClose]);

  // A new section starts at its own title, never mid-way down the last one.
  useEffect(() => {
    controlsRef.current?.scrollTo({ top: 0 });
  }, []);

  const patch = useCallback(
    (partial: Partial<EventSetup>) => {
      setDraft((current) => ({ ...current, ...partial }));
      const [field] = Object.keys(partial);
      trackOrg("setup.field_changed", {
        event_id: eventId,
        section,
        field: field ?? "",
      });
    },
    [eventId, section],
  );

  /**
   * Sends the preview to the screen a control affects and outlines the element
   * it changes, so the organizer never has to hunt for where their edit went.
   */
  const onFocusField = useCallback(
    (next: PreviewScreen, element: PreviewTarget) => {
      setScreen(next);
      setTarget(element);
      trackOrg("setup.preview_screen", {
        event_id: eventId,
        screen: next,
        via: "auto",
      });
      if (targetTimer.current) window.clearTimeout(targetTimer.current);
      targetTimer.current = window.setTimeout(() => setTarget(null), 600);
    },
    [eventId],
  );

  function resetSection() {
    const fresh = defaultSetup({
      name: saved.details.name,
      slug: saved.details.slug,
    });
    patch({ [section]: fresh[section] } as Partial<EventSetup>);
    trackOrg("setup.reset", { event_id: eventId, scope: "section" });
    setConfirm(null);
  }

  async function save(): Promise<boolean> {
    // Nothing to save to: leave the draft and the analytics stream alone.
    if (!onSave || saving) return false;
    // A typo in a token would silently vanish from the attendee's screen, so
    // it is caught here and named.
    const strings = [
      draft.words.welcome.footerLeft,
      draft.words.completion.headline,
      draft.words.completion.body,
    ].filter(Boolean) as string[];
    const bad = strings.flatMap(unknownTokens);
    if (bad.length > 0) return false;

    setSaving(true);
    setSaveMessage(null);
    const result = await onSave({ ...draft, version: draft.version });
    setSaving(false);

    if (!result.ok) {
      // The draft stays as it was, so a failed save costs the organizer nothing.
      setSaveMessage({ kind: "error", text: result.message });
      return false;
    }

    setDraft(result.setup);
    if (result.notice) setSaveMessage({ kind: "notice", text: result.notice });
    try {
      window.localStorage.removeItem(draftKey(eventId));
    } catch {}
    trackOrg("setup.saved", {
      event_id: eventId,
      changed_fields: changes,
      had_contrast_warning: result.notice !== null,
    });
    setSavedFlash(true);
    setTimeout(() => setSavedFlash(false), 2000);
    return true;
  }

  const tokenErrors = useMemo(() => {
    const strings: Array<[string, string | null]> = [
      [copy.token_fields.footer_left, draft.words.welcome.footerLeft],
      [copy.token_fields.completion_headline, draft.words.completion.headline],
      [copy.token_fields.completion_body, draft.words.completion.body],
    ];
    return strings.flatMap(([label, value]) =>
      value ? unknownTokens(value).map((token) => `${label}: {${token}}`) : [],
    );
  }, [draft]);

  if (!open) return null;

  const meta = SECTIONS.find((s) => s.id === section) ?? SECTIONS[0];
  const sectionProps = {
    draft,
    patch,
    onFocusField,
    suggestionScores,
  };

  const saveButton = (
    <Button
      variant="primary"
      size="sm"
      disabled={
        !canSave || saving || (!dirty && !savedFlash) || tokenErrors.length > 0
      }
      onClick={() => void save()}
    >
      {saving
        ? copy.footer.saving
        : savedFlash
          ? copy.footer.saved
          : copy.footer.save}
    </Button>
  );

  return createPortal(
    <div className="fixed inset-0 z-[120] flex items-center justify-center sm:p-4">
      <button
        type="button"
        aria-label={copy.close_label}
        onClick={requestClose}
        className="absolute inset-0 h-full w-full cursor-default bg-heading/60 backdrop-blur-[8px] motion-safe:animate-in motion-safe:fade-in motion-safe:duration-200"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label={copy.dialog_label}
        className="relative flex h-[100dvh] w-screen max-w-[1280px] flex-col overflow-hidden border border-border bg-surface shadow-2xl sm:h-[88vh] sm:max-h-[820px] sm:w-[92vw] sm:rounded-2xl motion-safe:animate-in motion-safe:fade-in motion-safe:zoom-in-95 motion-safe:duration-200"
      >
        <div className="flex min-h-0 flex-1 flex-col md:flex-row">
          {/* Sections rail: a scrolling strip on phones, a column from md. */}
          <nav className="shrink-0 border-b border-border bg-surface-2 max-md:overflow-x-auto md:w-[200px] md:overflow-y-auto md:border-b-0 md:border-r md:py-3">
            <p className="hidden px-4 pb-2 text-[11px] font-bold uppercase tracking-[0.12em] text-text-faint md:block">
              {copy.rail_title}
            </p>
            <ul className="max-md:flex">
              {SECTIONS.map((item, i) => {
                const active = item.id === section;
                const touched =
                  saved[item.id] !== draft[item.id] &&
                  JSON.stringify(saved[item.id]) !==
                    JSON.stringify(draft[item.id]);
                return (
                  <li key={item.id} className="max-md:shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setSection(item.id);
                        setScreen(SECTION_SCREEN[item.id]);
                        setTarget(null);
                        controlsRef.current?.scrollTo({ top: 0 });
                      }}
                      className={[
                        "flex w-full items-center gap-2 whitespace-nowrap border-b-2 px-4 py-2.5 text-left text-[13px] transition-colors md:border-b-0 md:border-l-2",
                        active
                          ? "border-primary bg-primary-tint font-semibold text-primary"
                          : "border-transparent text-muted-foreground hover:bg-hover hover:text-foreground",
                      ].join(" ")}
                    >
                      <span className="w-3 shrink-0 text-[11px] tabular-nums text-text-faint">
                        {i + 1}
                      </span>
                      <span className="min-w-0 flex-1 truncate">
                        {item.title}
                      </span>
                      {touched && (
                        <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-primary">
                          <span className="sr-only">{copy.unsaved_marker}</span>
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>

            {/*
              Outside the numbered list on purpose: the tiles count six
              sections, so a seventh row here would contradict them.
            */}
            <div className="mt-3 hidden border-t border-border px-4 pt-3 md:block">
              <Tooltip label={copy.demographics.tooltip}>
                <span className="flex w-full items-center gap-2 text-[13px] text-text-faint">
                  <span className="flex-1">{copy.demographics.label}</span>
                  <span className="rounded-full bg-surface-3 px-1.5 py-0.5 text-[10px] font-bold uppercase text-muted-foreground">
                    {copy.demographics.soon}
                  </span>
                </span>
              </Tooltip>
            </div>
          </nav>

          {/* Controls */}
          <div
            ref={controlsRef}
            className="min-w-0 flex-1 overflow-y-auto px-4 py-5 sm:px-8 sm:py-6"
          >
            <div className="mb-6 flex items-start justify-between gap-4">
              <div>
                <h2 className="text-[18px] font-bold text-heading">
                  {meta.title}
                </h2>
                <p className="mt-1 max-w-[52ch] text-[13px] leading-relaxed text-muted-foreground">
                  {meta.description}
                </p>
              </div>
              <button
                type="button"
                onClick={requestClose}
                aria-label={copy.close}
                className="shrink-0 rounded-sm p-1.5 text-muted-foreground transition-colors hover:bg-hover hover:text-foreground"
              >
                <X size={18} />
              </button>
            </div>

            {section === "details" && <DetailsSection {...sectionProps} />}
            {section === "look" && <LookSection {...sectionProps} />}
            {section === "words" && <WordsSection {...sectionProps} />}
            {section === "questions" && <QuestionsSection {...sectionProps} />}
            {section === "categories" && (
              <CategoriesSection {...sectionProps} />
            )}
            {section === "matching" && <MatchingSection {...sectionProps} />}
          </div>

          {/* Preview */}
          <aside className="hidden w-[400px] shrink-0 flex-col border-l border-border bg-surface-2 px-5 py-5 xl:flex">
            <SetupPreview
              setup={draft}
              screen={screen}
              onScreen={(next, via) => {
                setScreen(next);
                setTarget(null);
                trackOrg("setup.preview_screen", {
                  event_id: eventId,
                  screen: next,
                  via,
                });
              }}
              target={target}
              desktop={desktop}
              onDesktop={setDesktop}
              replayKey={replayKey}
              onReplay={() => setReplayKey((k) => k + 1)}
              showMatchCard={section === "matching"}
            />
          </aside>
        </div>

        {/* Footer */}
        <footer className="shrink-0 border-t border-border bg-surface px-6 py-3">
          {/*
            The confirm replaces the action row rather than sitting above it.
            Stacking them put two buttons labelled Discard on screen at once
            and shoved the preview up by the height of the bar.
          */}
          {confirm ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-[13px] text-warning-fg">
                {confirm === "close"
                  ? fill(
                      changes === 1
                        ? copy.confirm.unsaved_one
                        : copy.confirm.unsaved_many,
                      { n: changes },
                    )
                  : fill(copy.confirm.reset_prompt, { section: meta.title })}
              </p>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setConfirm(null)}
                >
                  {copy.confirm.keep_editing}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    if (confirm === "close") {
                      setDraft(saved);
                      try {
                        window.localStorage.removeItem(draftKey(eventId));
                      } catch {}
                      setConfirm(null);
                      onClose();
                    } else {
                      resetSection();
                    }
                  }}
                  className="border-danger-fg text-danger-fg hover:bg-danger-bg"
                >
                  {confirm === "close"
                    ? copy.confirm.discard_close
                    : copy.confirm.reset_section}
                </Button>
                {confirm === "close" && canSave && (
                  <Button
                    variant="primary"
                    size="sm"
                    disabled={tokenErrors.length > 0 || saving}
                    onClick={async () => {
                      const ok = await save();
                      setConfirm(null);
                      if (ok) onClose();
                    }}
                  >
                    {copy.confirm.save_close}
                  </Button>
                )}
              </div>
            </div>
          ) : (
            <>
              {saveMessage && (
                <p
                  role={saveMessage.kind === "error" ? "alert" : "status"}
                  className={`mb-2 text-[12px] ${saveMessage.kind === "error" ? "text-danger-fg" : "text-muted-foreground"}`}
                >
                  {saveMessage.text}
                </p>
              )}
              {tokenErrors.length > 0 && (
                <p className="mb-2 text-[12px] text-danger-fg">
                  {fill(copy.token_error, { field: tokenErrors[0] })}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-[12px] text-muted-foreground">
                  {dirty
                    ? fill(
                        changes === 1
                          ? copy.footer.unsaved_one
                          : copy.footer.unsaved_many,
                        { n: changes },
                      )
                    : copy.footer.none}
                </p>
                <div className="flex items-center gap-2">
                  <Tooltip
                    label={fill(copy.footer.reset_tooltip, {
                      section: meta.title,
                    })}
                  >
                    <button
                      type="button"
                      onClick={() => setConfirm("reset")}
                      className="rounded-sm px-2.5 py-1.5 text-[13px] font-medium text-muted-foreground transition-colors hover:text-foreground"
                    >
                      {copy.footer.reset_section}
                    </button>
                  </Tooltip>
                  <Tooltip label={copy.footer.discard_tooltip}>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={!dirty}
                      onClick={() => setDraft(saved)}
                    >
                      {copy.footer.discard}
                    </Button>
                  </Tooltip>
                  {canSave ? (
                    saveButton
                  ) : (
                    <Tooltip label={copy.footer.save_unavailable}>
                      <span>{saveButton}</span>
                    </Tooltip>
                  )}
                </div>
              </div>
            </>
          )}

          <p className="mt-2 flex items-center gap-1.5 text-[12px] leading-snug text-text-faint">
            <Clock size={12} className="shrink-0" />
            {canSave ? copy.footer.applies : copy.footer.preview_note}
          </p>
        </footer>
      </div>
    </div>,
    document.body,
  );
}
