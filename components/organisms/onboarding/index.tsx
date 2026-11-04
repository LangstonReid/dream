"use client";

/**
 * Attendee onboarding, v3.
 *
 *   welcome   the invitation
 *   identity  who you are: name, email, and what the event asks for
 *   dreams    one screen each, as many as the organizer asked for
 *   gives     one screen each
 *   preview   who is already in the room (when the event shows it)
 *   review    second-person read-back, done-when, finish
 *
 * The whole draft lives here; the steps are presentational. Nothing is saved
 * until Finish, so Back is always safe. What is asked, in what order and with
 * which chips comes from the event's published setup (`config`).
 */

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { fill } from "@/lib/copy/account";
import { onboarding } from "@/lib/copy/onboarding";
import { returning as returningCopy } from "@/lib/copy/returning";
import { track } from "@/lib/onboarding/analytics";
import { completionTarget } from "@/lib/onboarding/completion-target";
import {
  buildOnboardingConfig,
  type FlowStep,
} from "@/lib/onboarding/event-config";
import { validateIdentity } from "@/lib/onboarding/identity";
import { validateRegionalPhoneNumber } from "@/lib/onboarding/phone";
import { COMPLETION_OPEN_HOME } from "@/lib/onboarding/strings";
import { buildProfile, serializeEntry } from "@/lib/onboarding/submission";
import {
  emptyInventory,
  type GiveSuggestion,
  type Inventory,
  suggestGives,
} from "@/lib/onboarding/suggest-gives";
import {
  customTemplate,
  renderSentence,
  resolveTemplate,
} from "@/lib/onboarding/templates";
import type { CategoryKey, DraftEntry, Side } from "@/lib/onboarding/types";
import {
  type EventSetup,
  timeEstimate,
  tokenValues,
} from "@/lib/organizer/setup-defaults";
import { createClient } from "@/lib/supabase/client";
import {
  type EntryErrors,
  ghostSeed,
  templateOf,
} from "./composer/entry-composer";
import type { SlotState } from "./composer/sentence-editor";
import { OnboardingProvider } from "./config";
import { StepFooter } from "./fields";
import { FreeLineModal } from "./free-line-modal";
import { GiveSuggestions } from "./give-suggestions";
import { HostGives } from "./host-gives";
import {
  BringThese,
  type BroughtEntry,
  type ReturningInfo,
  WelcomeBack,
} from "./returning";
import { type EditTarget, ReviewEditModal } from "./review-edit-modal";
import { OnboardingShell } from "./shell";
import { StepEntries } from "./step-entries";
import { StepIdentity } from "./step-identity";
import { StepInventory } from "./step-inventory";
import { StepPreview } from "./step-preview";
import { StepReview } from "./step-review";
import { Success } from "./success";
import {
  type Errors,
  emptyDraft,
  type Identity,
  MIN_ENTRIES,
  type OnboardingDraft,
} from "./types";
import { Welcome } from "./welcome";

const copy = onboarding.flow;

/** How long Finish waits for the server before telling the attendee. */
const FINISH_TIMEOUT_MS = 45_000;
/** How long the sign-in after Finish may take before the screen moves on. */
const SESSION_WAIT_MS = 6_000;

export interface OnboardingProps {
  eventId: string;
  eventName: string;
  logoUrl?: string | null;
  attendeeName?: string;
  attendeeEmail?: string;
  replyLink?: string | null;
  /** The invite's token. Absent on the shared join link. */
  inviteToken?: string;
  organizerPreview?: boolean;
  /** The event's published setup, laid over the Dream defaults. */
  setup: EventSetup;
  /** The invite's address already has a Dream account. */
  returning?: ReturningInfo;
  /** Back from the emailed link, signed in: straight to "Bring these". */
  resume?: boolean;
  /** Back from Google on the shared link: carry on as that person. */
  googleReturn?: boolean;
}

/** What the server said when the attendee finished. */
interface FinishResult {
  signedIn: boolean;
  next: string | null;
  email: string | null;
}

interface CompleteResponse {
  success: boolean;
  message?: string;
  /** One-time session token for invited attendees; null for public join. */
  tokenHash?: string | null;
  accountEmail?: string;
  next?: string;
}

interface PublicJoinResponse {
  success: boolean;
  message?: string;
  data?: {
    token: string | null;
    onboarded?: boolean;
    /** The address was invited by the organizer, so only the invite opens it. */
    invited?: boolean;
    name?: string;
    email?: string;
  };
}

/** Clears welcome-seen flags written by earlier builds. */
function clearWelcomeFlags(): void {
  for (const store of [window.localStorage, window.sessionStorage]) {
    try {
      for (const key of Object.keys(store)) {
        if (key.startsWith("dream.welcome_seen.")) store.removeItem(key);
      }
    } catch {
      // Blocked storage has nothing to clear.
    }
  }
}

function splitName(full: string): { first: string; last: string } {
  const [first = "", ...rest] = full.trim().split(/\s+/);
  return { first, last: rest.join(" ") };
}

export function Onboarding({
  eventId,
  eventName,
  logoUrl,
  attendeeName,
  attendeeEmail,
  replyLink = null,
  inviteToken,
  organizerPreview = false,
  setup,
  returning,
  resume = false,
  googleReturn = false,
}: OnboardingProps): React.ReactElement {
  const router = useRouter();
  const config = useMemo(() => buildOnboardingConfig(setup), [setup]);
  const stepCount = config.steps.length;

  /** The attendee's token: the invite's, or the one a public join is given. */
  const [token, setToken] = useState<string | null>(inviteToken ?? null);
  const [showWelcome, setShowWelcome] = useState(
    () => !(resume && returning) && !googleReturn,
  );
  /** The returning path: "Welcome back", then "Bring these". */
  const [returningStage, setReturningStage] = useState<null | "back" | "bring">(
    resume && returning ? "bring" : null,
  );
  const [bringStep, setBringStep] = useState<1 | 2>(1);
  /** "Not Maya?": join as someone else, with the email unlocked. */
  const [notYou, setNotYou] = useState(false);
  const [finish, setFinish] = useState<FinishResult | null>(null);
  const [opening, setOpening] = useState(false);
  /** Set once Google or a public join has settled an address we cannot edit. */
  const [emailLocked, setEmailLocked] = useState(false);
  const welcomeShownAt = useRef<number>(0);

  const [step, setStep] = useState<FlowStep>("identity");
  /** Which of the dreams or gives is on screen. */
  const [entryIndex, setEntryIndex] = useState(0);

  const [draft, setDraft] = useState<OnboardingDraft>(() => {
    const phoneCountry = (
      config.phoneRegions.includes("US") ? "US" : config.phoneRegions[0]
    ) as Identity["phoneCountry"];
    const base = emptyDraft(config.entries, phoneCountry);
    if (attendeeName) {
      const { first, last } = splitName(attendeeName);
      base.identity.firstName = first;
      base.identity.lastName = last;
    }
    if (attendeeEmail) base.identity.email = attendeeEmail;
    return base;
  });

  /** Ghost / kept / filled, per entry, per slot. */
  const [dreamStates, setDreamStates] = useState<Record<string, SlotState>[]>(
    () => draft.dreams.map((d) => ghostSeed(templateOf("dream", d)).states),
  );
  const [giveStates, setGiveStates] = useState<Record<string, SlotState>[]>(
    () => draft.gives.map((g) => ghostSeed(templateOf("give", g)).states),
  );

  const [identityErrors, setIdentityErrors] = useState<Errors>({});
  const [entryError, setEntryError] = useState<EntryErrors>({});
  const [stepError, setStepError] = useState<string | null>(null);

  const [editing, setEditing] = useState<EditTarget | null>(null);
  const [freeLineOpen, setFreeLineOpen] = useState(false);

  /** The warm-up questions, and the candidates they produce. */
  const [inventory, setInventory] = useState<Inventory>(emptyInventory);
  const [showInventory, setShowInventory] = useState(false);
  const [suggestions, setSuggestions] = useState<GiveSuggestion[]>([]);
  const [hostGivesHidden, setHostGivesHidden] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [joining, setJoining] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const phone = useMemo(
    () =>
      validateRegionalPhoneNumber(
        draft.identity.phoneInput,
        draft.identity.phoneCountry,
      ),
    [draft.identity.phoneInput, draft.identity.phoneCountry],
  );

  const words = setup.words;
  const welcomeTokens = useMemo(() => tokenValues(setup), [setup]);
  const minutes = useMemo(() => timeEstimate(setup.questions), [setup]);

  useEffect(() => {
    clearWelcomeFlags();
    welcomeShownAt.current = Date.now();
    track("welcome.viewed", eventId, {
      referrer: typeof document !== "undefined" ? document.referrer : "",
    });
  }, [eventId]);

  // ── Current entry ──────────────────────────────────────────────────────────

  const side: Side = step === "dreams" ? "dream" : "give";
  const list = side === "dream" ? draft.dreams : draft.gives;
  const statesList = side === "dream" ? dreamStates : giveStates;
  const current = list[entryIndex];
  const currentStates = statesList[entryIndex] ?? {};
  const total = config.entries[side];
  const stepNumber = config.steps.indexOf(step) + 1;

  const updateIdentity = useCallback((patch: Partial<Identity>) => {
    setDraft((prev) => ({ ...prev, identity: { ...prev.identity, ...patch } }));
    setIdentityErrors((prev) => {
      const next = { ...prev };
      for (const key of Object.keys(patch)) {
        delete next[
          key === "phoneInput" || key === "phoneCountry" ? "phone" : key
        ];
      }
      return next;
    });
    setStepError(null);
  }, []);

  function updateEntry(
    patch: Partial<DraftEntry>,
    nextStates?: Record<string, SlotState>,
  ) {
    setDraft((prev) => {
      const target = side === "dream" ? prev.dreams : prev.gives;
      const next = target.slice();
      next[entryIndex] = { ...next[entryIndex], ...patch };
      return side === "dream"
        ? { ...prev, dreams: next }
        : { ...prev, gives: next };
    });
    if (nextStates) setStatesAt(nextStates);
    setEntryError({});
    setStepError(null);
  }

  function setStatesAt(next: Record<string, SlotState>) {
    const setter = side === "dream" ? setDreamStates : setGiveStates;
    setter((prev) => {
      const copyOf = prev.slice();
      copyOf[entryIndex] = next;
      return copyOf;
    });
  }

  // ── Public join and Google ─────────────────────────────────────────────────

  /**
   * Lets a guest on the shared link in and returns whether it worked. With
   * `useSession` the server takes name and email from the Google session
   * instead of from this form.
   */
  const joinPublic = useCallback(
    async (body: {
      name?: string;
      email?: string;
      useSession?: boolean;
    }): Promise<boolean> => {
      setJoining(true);
      setSubmitError(null);
      try {
        const res = await fetch(`/api/event/${eventId}/public-join`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        const json = (await res.json()) as PublicJoinResponse;

        if (json.success && json.data?.onboarded) {
          setSubmitError(copy.already_joined);
          return false;
        }
        if (json.success && json.data?.invited) {
          setSubmitError(copy.invited_use_link);
          return false;
        }
        if (!json.success || !json.data?.token) {
          setSubmitError(json.message ?? copy.join_failed);
          return false;
        }

        const settled = json.data;
        setToken(settled.token);
        // The row now holds this address, so it stays as the server settled it.
        setEmailLocked(true);
        const { first, last } = splitName(settled.name ?? body.name ?? "");
        setDraft((prev) => ({
          ...prev,
          identity: {
            ...prev.identity,
            firstName: first || prev.identity.firstName,
            lastName: last || prev.identity.lastName,
            email: settled.email ?? body.email ?? prev.identity.email,
          },
        }));
        return true;
      } catch {
        setSubmitError(copy.join_failed);
        return false;
      } finally {
        setJoining(false);
      }
    },
    [eventId],
  );

  // Back from Google: carry on as the person who just signed in. Only when the
  // page was opened with the return flag, so merely being signed in never
  // joins anyone. The flag is dropped from the address so a refresh does not
  // repeat it.
  const returnedFromGoogle = useRef(false);
  useEffect(() => {
    if (!googleReturn || inviteToken || returnedFromGoogle.current) return;
    returnedFromGoogle.current = true;
    const params = new URLSearchParams(window.location.search);
    params.delete("google");
    const query = params.toString();
    window.history.replaceState(
      null,
      "",
      `${window.location.pathname}${query ? `?${query}` : ""}`,
    );
    void joinPublic({ useSession: true });
  }, [googleReturn, inviteToken, joinPublic]);

  // ── Validation ─────────────────────────────────────────────────────────────

  function validateEntry(
    entry: DraftEntry,
    states: Record<string, SlotState>,
  ): EntryErrors {
    const found: EntryErrors = {};
    if (!entry.category && !entry.enteredAsCustom) {
      found.category = copy.pick_category.replace(
        "{noun}",
        side === "dream" ? "dream" : "give",
      );
      return found;
    }

    const template = templateOf(side, entry);

    // Nothing ghosted may submit silently: every slot is kept or filled.
    const untouched = Object.keys(template.slots).filter(
      (name) => (states[name] ?? "ghost") === "ghost",
    );
    if (untouched.length > 0) found.slots = untouched;

    // Anti-convergence: an entry identical to the shipped example says nothing.
    if (
      renderSentence(template, entry.slots).trim() === template.example.trim()
    ) {
      found.example = copy.example_same;
    }

    // And at least one slot must be the attendee's own words, not a tapped chip.
    const authored = Object.entries(states).some(([name, state]) => {
      if (state !== "filled") return false;
      const value = (entry.slots[name] ?? "").trim();
      const def = template.slots[name];
      return value.length > 0 && !def.chips.includes(value);
    });
    if (!authored && !found.example) {
      found.example = copy.own_words;
    }

    return found;
  }

  const hasError = (e: EntryErrors) =>
    Boolean(e.category || e.example || (e.slots && e.slots.length > 0));

  /** True once this side has at least the minimum complete. */
  const canFinishEarly =
    entryIndex >= MIN_ENTRIES &&
    !hasError(validateEntry(list[0], statesList[0] ?? {}));

  // ── Navigation ─────────────────────────────────────────────────────────────

  function scrollTop() {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function goNext() {
    if (showInventory) {
      leaveInventory();
      return;
    }

    if (step === "identity") {
      void leaveIdentity();
      return;
    }

    if (step === "dreams" || step === "gives") {
      const found = validateEntry(current, currentStates);
      setEntryError(found);
      if (found.example === copy.example_same) {
        track("onboarding.example_block_hit", eventId, {
          templateId: templateOf(side, current).id,
        });
      }
      if (hasError(found)) {
        setStepError(null);
        scrollTop();
        return;
      }
      if (entryIndex + 1 < list.length) {
        setEntryIndex(entryIndex + 1);
        setEntryError({});
        scrollTop();
        return;
      }
      advanceStep();
      return;
    }

    if (step === "review") {
      void submit();
      return;
    }
    advanceStep();
  }

  /** Checks the details, lets a public joiner in, then moves on. */
  async function leaveIdentity() {
    const found = validateIdentity(draft.identity, {
      phone: config.phone,
      personalLink: config.personalLink,
    });
    setIdentityErrors(found);
    if (Object.keys(found).length > 0) {
      setStepError(onboarding.identity.check_fields);
      scrollTop();
      return;
    }
    // A guest on the shared link has no attendee row until now.
    if (!token) {
      const name =
        `${draft.identity.firstName} ${draft.identity.lastName}`.trim();
      const ok = await joinPublic({
        name,
        email: draft.identity.email.trim().toLowerCase(),
      });
      if (!ok) return;
    }
    advanceStep();
  }

  function advanceStep() {
    setEntryIndex(0);
    setEntryError({});
    setStepError(null);
    const next = config.steps[config.steps.indexOf(step) + 1];
    if (!next) return;
    // Leaving the dreams, pause for the warm-up that makes Give 1 easy.
    if (step === "dreams" && config.warmup) setShowInventory(true);
    setStep(next);
    scrollTop();
  }

  /** Leaves the warm-up and opens Give 1 with whatever it produced. */
  function leaveInventory() {
    setSuggestions(suggestGives(draft.dreams, inventory));
    setShowInventory(false);
    scrollTop();
  }

  /** Turns a candidate into the entry on screen, pre-filled. */
  function useSuggestion(suggestion: GiveSuggestion) {
    const next = resolveTemplate(
      "give",
      suggestion.category,
      suggestion.subTemplate,
    );
    const seed = ghostSeed(next);
    const states = { ...seed.states };
    for (const name of Object.keys(suggestion.slots)) states[name] = "filled";
    updateEntry(
      {
        category: suggestion.category,
        subTemplate: suggestion.subTemplate,
        templateId: next.id,
        enteredAsCustom: false,
        slots: { ...seed.slots, ...suggestion.slots },
      },
      states,
    );
    setSuggestions([]);
  }

  /** "Finish with what I have": drop the unstarted entries and move on. */
  function finishEarly() {
    const keep = entryIndex;
    setDraft((prev) => ({
      ...prev,
      ...(side === "dream"
        ? { dreams: prev.dreams.slice(0, keep) }
        : { gives: prev.gives.slice(0, keep) }),
    }));
    const setter = side === "dream" ? setDreamStates : setGiveStates;
    setter((prev) => prev.slice(0, keep));
    advanceStep();
  }

  function goBack() {
    setStepError(null);
    setEntryError({});
    // Back out of the warm-up to the last dream written.
    if (showInventory) {
      setShowInventory(false);
      setStep("dreams");
      setEntryIndex(Math.max(0, draft.dreams.length - 1));
      scrollTop();
      return;
    }
    if ((step === "dreams" || step === "gives") && entryIndex > 0) {
      setEntryIndex(entryIndex - 1);
      scrollTop();
      return;
    }
    const prev = config.steps[config.steps.indexOf(step) - 1];
    if (!prev) return;
    setStep(prev);
    setEntryIndex(
      prev === "dreams"
        ? Math.max(0, draft.dreams.length - 1)
        : prev === "gives"
          ? Math.max(0, draft.gives.length - 1)
          : 0,
    );
    scrollTop();
  }

  // ── Submit ─────────────────────────────────────────────────────────────────

  /**
   * Finishing creates the attendee's Dream account. An invite proves the
   * address, so the server hands back a one-time session token and the
   * attendee is signed in before the celebration ends. A guest on the shared
   * link gets their session from the link we email instead.
   */
  async function adoptAccountSession(json: CompleteResponse) {
    if (!json.tokenHash) return;
    // Best effort, and never allowed to hold the screen: the event side is
    // already complete, and a session that did not land just means Home asks
    // them to sign in.
    const gaveUp = new Promise<void>((resolve) =>
      window.setTimeout(resolve, SESSION_WAIT_MS),
    );
    try {
      await Promise.race([
        createClient().auth.verifyOtp({
          type: "magiclink",
          token_hash: json.tokenHash,
        }),
        gaveUp,
      ]);
    } catch {
      // Home will ask them to sign in; the event side is already complete.
    }
  }

  /** Sends the finished onboarding. Returns whether the event accepted it. */
  async function complete(input: {
    profile: ReturnType<typeof buildProfile>;
    dreams: ReturnType<typeof serializeEntry>[];
    gives: ReturnType<typeof serializeEntry>[];
    notificationEmail: string | null;
  }): Promise<boolean> {
    if (!token) {
      setSubmitError(copy.join_failed);
      return false;
    }
    const form = new FormData();
    form.append("token", token);
    form.append("profile", JSON.stringify(input.profile));
    form.append("dreams", JSON.stringify(input.dreams));
    form.append("gives", JSON.stringify(input.gives));
    if (input.notificationEmail) {
      form.append("notificationEmail", input.notificationEmail);
    }

    // A request that never answers would leave the button on "Working..." for
    // good. The attendee gets the error and can try again.
    const controller = new AbortController();
    const timer = window.setTimeout(
      () => controller.abort(),
      FINISH_TIMEOUT_MS,
    );
    let json: CompleteResponse;
    try {
      const res = await fetch(`/api/onboarding/${eventId}/complete`, {
        method: "POST",
        body: form,
        signal: controller.signal,
      });
      json = (await res.json()) as CompleteResponse;
    } finally {
      window.clearTimeout(timer);
    }
    if (!json.success) {
      setSubmitError(json.message ?? copy.generic_error);
      return false;
    }
    await adoptAccountSession(json);
    setFinish({
      signedIn: Boolean(json.tokenHash),
      next: json.next ?? null,
      email: json.accountEmail ?? null,
    });
    return true;
  }

  async function submit() {
    setSubmitting(true);
    setSubmitError(null);
    try {
      const typed = draft.identity.email.trim().toLowerCase();
      // On an invite the account stays with the address the invite proved;
      // a different address typed here is only where notifications go.
      const notificationEmail =
        inviteToken &&
        attendeeEmail &&
        typed &&
        typed !== attendeeEmail.trim().toLowerCase()
          ? typed
          : null;

      const ok = await complete({
        profile: buildProfile(
          draft.identity,
          config,
          phone.value?.e164 ?? null,
        ),
        dreams: draft.dreams.map((d) =>
          serializeEntry("dream", d, templateOf("dream", d)),
        ),
        gives: draft.gives.map((g) =>
          serializeEntry("give", g, templateOf("give", g)),
        ),
        notificationEmail,
      });
      if (ok) setDone(true);
    } catch {
      setSubmitError(copy.generic_error);
    } finally {
      setSubmitting(false);
    }
  }

  /** Finish from "Bring these": the guest's own saved entries, plus any added. */
  async function submitBrought(entries: BroughtEntry[]): Promise<boolean> {
    setSubmitting(true);
    setSubmitError(null);
    try {
      const toEntry = (e: BroughtEntry) => ({
        description: e.text.trim(),
        category: e.category || null,
        tags: [],
        details: {},
      });
      const ok = await complete({
        profile: {
          fullName: attendeeName?.trim() || returning?.firstName || "",
          phone: null,
          personalLink: null,
          linkedin: null,
          instagram: null,
          city: null,
          country: null,
        },
        dreams: entries.filter((e) => e.kind === "dream").map(toEntry),
        gives: entries.filter((e) => e.kind === "give").map(toEntry),
        notificationEmail: null,
      });
      if (ok) setDone(true);
      return ok;
    } catch {
      setSubmitError(copy.generic_error);
      return false;
    } finally {
      setSubmitting(false);
    }
  }

  // ── Free line ──────────────────────────────────────────────────────────────

  /**
   * Saves a free-written entry.
   *
   * The attendee's sentence is kept verbatim as the description and parked in
   * the custom template's first slot, so nothing downstream has to special
   * case it. `enteredAsCustom` marks it as their wording, not ours.
   */
  function saveFreeLine(text: string, category: CategoryKey) {
    const custom = customTemplate(side);
    updateEntry(
      {
        category,
        subTemplate: null,
        templateId: custom.id,
        enteredAsCustom: true,
        freeText: text,
        slots: { ...custom.exampleSlots, what: text },
        doneWhen: side === "dream" ? (custom.doneWhen?.default ?? "") : "",
      },
      Object.fromEntries(
        Object.keys(custom.slots).map((name) => [
          name,
          name === "what" ? "filled" : "kept",
        ]),
      ),
    );
    setFreeLineOpen(false);
  }

  // ── Render ─────────────────────────────────────────────────────────────────

  const context = { eventId, token, config };
  const shellProps = {
    eventName,
    subname: setup.details.subname,
    logoUrl,
    organizerPreview,
  };

  if (done) {
    const destination = words.completion.destination;
    const target = completionTarget({
      destination,
      signedIn: finish?.signedIn ?? false,
      next: finish?.next ?? null,
      accountEmail: finish?.email ?? null,
    });
    return (
      <OnboardingShell {...shellProps} step={stepCount} totalSteps={stepCount}>
        <Success
          firstName={draft.identity.firstName || returning?.firstName || ""}
          busy={opening}
          words={words}
          tokens={welcomeTokens}
          celebration={setup.look.celebration}
          primary={setup.look.primary}
          secondary={setup.look.secondary}
          ctaOverride={finish?.signedIn ? undefined : COMPLETION_OPEN_HOME}
          hideCta={target === null}
          onContinue={() => {
            if (!target) return;
            setOpening(true);
            if (target.external) window.location.assign(target.href);
            else router.push(target.href);
          }}
        />
      </OnboardingShell>
    );
  }

  if (showWelcome) {
    return (
      <OnboardingShell
        {...shellProps}
        step={1}
        totalSteps={stepCount}
        barLabel={copy.invitation}
        fullHeight
      >
        <Welcome
          eventName={eventName}
          eventId={eventId}
          replyLink={replyLink}
          words={words}
          tokens={welcomeTokens}
          minutes={minutes}
          onJoin={() => {
            track("welcome.join_clicked", eventId, {
              secondsOnPage: welcomeShownAt.current
                ? Math.round((Date.now() - welcomeShownAt.current) / 1000)
                : 0,
            });
            setShowWelcome(false);
            if (returning) setReturningStage("back");
            scrollTop();
          }}
          onReplyClick={() => track("welcome.reply_clicked", eventId)}
        />
      </OnboardingShell>
    );
  }

  if (returningStage && returning) {
    const resumeHref = `/event/${eventId}?token=${encodeURIComponent(inviteToken ?? "")}&resume=1`;
    return (
      <OnboardingShell
        {...shellProps}
        step={returningStage === "bring" ? bringStep : 1}
        totalSteps={2}
        barLabel={returningStage === "back" ? copy.invitation : undefined}
      >
        {returningStage === "back" ? (
          <WelcomeBack
            info={returning}
            eventName={eventName}
            resumeHref={resumeHref}
            onSignedIn={() => {
              setReturningStage("bring");
              scrollTop();
            }}
            onNotYou={() => {
              setReturningStage(null);
              setNotYou(true);
              setDraft((prev) => ({
                ...prev,
                identity: {
                  ...prev.identity,
                  firstName: "",
                  lastName: "",
                  email: "",
                },
              }));
              scrollTop();
            }}
          />
        ) : (
          <BringThese
            eventName={eventName}
            step={bringStep}
            onStep={(n) => {
              setBringStep(n);
              scrollTop();
            }}
            busy={submitting}
            error={submitError}
            onFinish={async (entries) => {
              const ok = await submitBrought(entries);
              if (ok) scrollTop();
            }}
          />
        )}
      </OnboardingShell>
    );
  }

  /**
   * True when nothing on this step would render.
   *
   * An entry step with no entry to show used to fall through every branch and
   * paint an empty page, which dead-ends the flow with no way back. Now it
   * surfaces as a recoverable error instead.
   */
  const stepIsEmpty =
    (step === "dreams" || step === "gives") && !showInventory && !current;

  return (
    <OnboardingProvider value={context}>
      <OnboardingShell
        {...shellProps}
        step={showInventory ? config.steps.indexOf("gives") : stepNumber}
        totalSteps={stepCount}
      >
        {notYou && returning && step === "identity" && (
          <p className="mb-6 border-l-2 border-primary bg-primary/[0.05] px-4 py-3 text-[14px] leading-[1.6] text-heading">
            {returningWarning(returning.email)}
          </p>
        )}
        {stepIsEmpty && (
          <div className="rounded-lg border border-border bg-surface p-8 text-center">
            <h2 className="mb-2 text-[20px] font-bold text-heading">
              {copy.not_loaded_title}
            </h2>
            <p className="mx-auto mb-6 max-w-[420px] text-[15px] leading-[1.6] text-text-dim">
              {copy.not_loaded_body}
            </p>
            <button
              type="button"
              onClick={() => {
                setEntryIndex(0);
                setEntryError({});
                setStepError(null);
              }}
              className="inline-flex min-h-11 items-center justify-center rounded-sm bg-primary px-6 text-[15px] font-bold text-primary-foreground transition hover:opacity-90"
            >
              {copy.try_again}
            </button>
          </div>
        )}

        {!showInventory && step === "identity" && (
          <StepIdentity
            identity={draft.identity}
            errors={identityErrors}
            onChange={updateIdentity}
            stepCount={stepCount}
            emailLocked={emailLocked}
            googleNext={
              inviteToken || emailLocked
                ? null
                : `/event/${eventId}/join?google=1`
            }
          />
        )}

        {showInventory && (
          <StepInventory
            inventory={inventory}
            onChange={(patch) =>
              setInventory((prev) => ({ ...prev, ...patch }))
            }
          />
        )}

        {!showInventory &&
          step === "gives" &&
          entryIndex === 0 &&
          !hostGivesHidden && (
            <HostGives
              gives={config.suggestedGives}
              hostName={setup.details.hostName?.trim() || null}
              eventId={eventId}
              onUse={(give) => {
                saveFreeLine(give.text, give.category);
                setHostGivesHidden(true);
              }}
              onHide={() => setHostGivesHidden(true)}
            />
          )}

        {!showInventory && step === "gives" && entryIndex === 0 && (
          <GiveSuggestions
            suggestions={suggestions}
            eventId={eventId}
            onUse={useSuggestion}
            onDismiss={(index) =>
              setSuggestions((prev) => prev.filter((_, i) => i !== index))
            }
          />
        )}

        {!showInventory &&
          (step === "dreams" || step === "gives") &&
          current && (
            <StepEntries
              side={side}
              index={entryIndex}
              total={total}
              stepNumber={stepNumber}
              stepCount={stepCount}
              draft={current}
              states={currentStates}
              errors={entryError}
              onChange={updateEntry}
              onStates={setStatesAt}
              onFreeLine={() => setFreeLineOpen(true)}
            />
          )}

        {!showInventory && step === "preview" && (
          <StepPreview stepNumber={stepNumber} stepCount={stepCount} />
        )}

        {!showInventory && step === "review" && (
          <StepReview
            stepNumber={stepNumber}
            stepCount={stepCount}
            draft={draft}
            phoneDisplay={phone.value?.formattedInternational ?? ""}
            eventId={eventId}
            onEdit={setEditing}
            onIdentity={updateIdentity}
            onDoneWhen={(index: number, value: string) =>
              setDraft((prev) => {
                const next = prev.dreams.slice();
                next[index] = { ...next[index], doneWhen: value };
                return { ...prev, dreams: next };
              })
            }
            onByWhen={(index: number, value) =>
              setDraft((prev) => {
                const next = prev.dreams.slice();
                next[index] = { ...next[index], byWhen: value };
                return { ...prev, dreams: next };
              })
            }
          />
        )}

        <ReviewEditModal
          target={editing}
          draft={draft}
          onCancel={() => setEditing(null)}
          onSave={(patch) => {
            setDraft((prev) => ({ ...prev, ...patch }));
            setEditing(null);
          }}
        />

        <FreeLineModal
          open={freeLineOpen}
          side={side}
          eventId={eventId}
          onCancel={() => setFreeLineOpen(false)}
          onSave={saveFreeLine}
        />

        <StepFooter
          onBack={step !== "identity" || entryIndex > 0 ? goBack : undefined}
          onNext={goNext}
          nextLabel={
            showInventory
              ? copy.continue
              : step === "review"
                ? copy.finish
                : copy.continue
          }
          busy={submitting || joining}
          error={submitError ?? stepError}
          secondary={
            !showInventory &&
            (step === "dreams" || step === "gives") &&
            canFinishEarly
              ? { label: copy.finish_early, onClick: finishEarly }
              : undefined
          }
        />
      </OnboardingShell>
    </OnboardingProvider>
  );
}

/** The warning shown when a returning guest joins under another address. */
function returningWarning(email: string): string {
  return fill(returningCopy.back.not_you_warning, { email });
}
