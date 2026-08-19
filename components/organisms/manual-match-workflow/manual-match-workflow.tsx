"use client";

import {
  AlertCircle,
  Check,
  Loader2,
  RotateCcw,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";

import { Avatar } from "@/components/atoms/avatar";
import { Button } from "@/components/atoms/button";
import {
  useCreateManualMatchBatch,
  useManualMatchingData,
} from "@/lib/hooks/use-admin";
import type { ManualMatchingData } from "@/lib/services";

type ManualMatchItem = ManualMatchingData["dreams"][number];
type AnchorSide = "dream" | "give";
type MobileTab = "dreams" | "gives";

interface ManualMatchWorkflowProps {
  eventId: string;
  isOpen: boolean;
  onClose: () => void;
}

interface AnchorState {
  side: AnchorSide;
  id: string;
}

interface DisabledState {
  disabled: boolean;
  reason?: "same_attendee" | "duplicate" | "submitting";
}

function pairKey(dreamId: string, giveId: string): string {
  return `${dreamId}:${giveId}`;
}

function reasonLabel(reason: DisabledState["reason"]): string | null {
  switch (reason) {
    case "same_attendee":
      return "Same attendee";
    case "duplicate":
      return "Already matched";
    case "submitting":
      return "Creating";
    default:
      return null;
  }
}

function filterItems(
  items: ManualMatchItem[],
  search: string,
): ManualMatchItem[] {
  const query = search.trim().toLowerCase();
  if (!query) return items;
  return items.filter((item) =>
    [
      item.attendeeName,
      item.attendeeEmail,
      item.category ?? "",
      item.text,
    ].some((value) => value.toLowerCase().includes(query)),
  );
}

export function ManualMatchWorkflow({
  eventId,
  isOpen,
  onClose,
}: ManualMatchWorkflowProps): React.ReactElement | null {
  const [mounted, setMounted] = useState(false);
  const [anchor, setAnchor] = useState<AnchorState | null>(null);
  const [selectedOpposite, setSelectedOpposite] = useState<Set<string>>(
    () => new Set(),
  );
  const [dreamSearch, setDreamSearch] = useState("");
  const [giveSearch, setGiveSearch] = useState("");
  const [mobileTab, setMobileTab] = useState<MobileTab>("dreams");
  const [localBlockedKeys, setLocalBlockedKeys] = useState<Set<string>>(
    () => new Set(),
  );
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set());
  const [error, setError] = useState<string | null>(null);

  const {
    data,
    isLoading,
    isError,
    error: loadError,
  } = useManualMatchingData(isOpen ? eventId : undefined);
  const createBatch = useCreateManualMatchBatch(eventId);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) return;
    const timeout = window.setTimeout(() => {
      setAnchor(null);
      setSelectedOpposite(new Set());
      setDreamSearch("");
      setGiveSearch("");
      setMobileTab("dreams");
      setLocalBlockedKeys(new Set());
      setExpandedIds(new Set());
      setError(null);
    }, 200);
    return () => window.clearTimeout(timeout);
  }, [isOpen]);

  const dreams = data?.dreams ?? [];
  const gives = data?.gives ?? [];

  const blockedKeys = useMemo(() => {
    const keys = new Set<string>();
    for (const pair of data?.blockedPairs ?? []) {
      keys.add(pairKey(pair.dreamId, pair.giveId));
    }
    for (const key of localBlockedKeys) keys.add(key);
    return keys;
  }, [data?.blockedPairs, localBlockedKeys]);

  const dreamMap = useMemo(
    () => new Map(dreams.map((dream) => [dream.id, dream])),
    [dreams],
  );
  const giveMap = useMemo(
    () => new Map(gives.map((give) => [give.id, give])),
    [gives],
  );

  const visibleDreams = useMemo(
    () => filterItems(dreams, dreamSearch),
    [dreams, dreamSearch],
  );
  const visibleGives = useMemo(
    () => filterItems(gives, giveSearch),
    [gives, giveSearch],
  );

  const selectedCount = selectedOpposite.size;
  const isSubmitting = createBatch.isPending;
  const isReady = anchor !== null && selectedCount > 0;
  const anchoredDream =
    anchor?.side === "dream" ? (dreamMap.get(anchor.id) ?? null) : null;
  const anchoredGive =
    anchor?.side === "give" ? (giveMap.get(anchor.id) ?? null) : null;

  function resetSelection() {
    setAnchor(null);
    setSelectedOpposite(new Set());
    setError(null);
  }

  function setNewAnchor(side: AnchorSide, id: string) {
    setAnchor((previous) => {
      if (previous?.side === side && previous.id === id) {
        setSelectedOpposite(new Set());
        return null;
      }
      setSelectedOpposite(new Set());
      return { side, id };
    });
    setError(null);
  }

  function toggleOpposite(id: string) {
    setSelectedOpposite((previous) => {
      const next = new Set(previous);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
    setError(null);
  }

  function toggleExpanded(id: string) {
    setExpandedIds((previous) => {
      const next = new Set(previous);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }

  function dreamDisabledState(dream: ManualMatchItem): DisabledState {
    if (isSubmitting) return { disabled: true, reason: "submitting" };
    if (anchor?.side !== "give") return { disabled: false };
    if (anchoredGive?.attendeeId === dream.attendeeId) {
      return { disabled: true, reason: "same_attendee" };
    }
    if (blockedKeys.has(pairKey(dream.id, anchor.id))) {
      return { disabled: true, reason: "duplicate" };
    }
    return { disabled: false };
  }

  function giveDisabledState(give: ManualMatchItem): DisabledState {
    if (isSubmitting) return { disabled: true, reason: "submitting" };
    if (anchor?.side !== "dream") return { disabled: false };
    if (anchoredDream?.attendeeId === give.attendeeId) {
      return { disabled: true, reason: "same_attendee" };
    }
    if (blockedKeys.has(pairKey(anchor.id, give.id))) {
      return { disabled: true, reason: "duplicate" };
    }
    return { disabled: false };
  }

  function handleDreamClick(dream: ManualMatchItem) {
    if (anchor?.side === "give") {
      const disabled = dreamDisabledState(dream);
      if (disabled.disabled) return;
      toggleOpposite(dream.id);
      return;
    }
    setNewAnchor("dream", dream.id);
  }

  function handleGiveClick(give: ManualMatchItem) {
    if (anchor?.side === "dream") {
      const disabled = giveDisabledState(give);
      if (disabled.disabled) return;
      toggleOpposite(give.id);
      return;
    }
    setNewAnchor("give", give.id);
  }

  async function handleCreate() {
    if (!anchor || selectedOpposite.size === 0 || isSubmitting) return;

    const pairs =
      anchor.side === "dream"
        ? Array.from(selectedOpposite).map((giveId) => ({
            dreamId: anchor.id,
            giveId,
          }))
        : Array.from(selectedOpposite).map((dreamId) => ({
            dreamId,
            giveId: anchor.id,
          }));

    setError(null);
    try {
      const result = await createBatch.mutateAsync(pairs);
      setLocalBlockedKeys((previous) => {
        const next = new Set(previous);
        for (const created of result.created) {
          next.add(pairKey(created.dreamId, created.giveId));
        }
        return next;
      });
      resetSelection();

      if (result.emailFailures.length > 0) {
        toast.warning(
          "Matches created. Some notifications failed and can be resent.",
        );
      } else {
        toast.success(
          pairs.length === 1
            ? "Match created and notifications sent."
            : `${pairs.length} matches created and notifications sent.`,
        );
      }
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Manual matches could not be created.";
      setError(message);
      toast.error(message);
    }
  }

  if (!mounted || !isOpen) return null;

  return createPortal(
    <div className="fixed inset-0 z-[2000] flex flex-col bg-background text-foreground">
      <div className="flex h-16 shrink-0 items-center justify-between border-b border-border bg-surface px-4 sm:px-7">
        <div className="min-w-0">
          <h2 className="font-serif text-lg font-bold leading-none text-foreground">
            Manual Match
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">
            {anchor
              ? selectedCount > 0
                ? `${selectedCount} pair${selectedCount === 1 ? "" : "s"} ready to create`
                : "Click cards on the opposite panel to select"
              : "Select any card to begin"}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {anchor && (
            <Button
              variant="outline"
              size="sm"
              onClick={resetSelection}
              disabled={isSubmitting}
              className="hidden items-center gap-1.5 rounded-sm border-border bg-transparent text-xs text-muted-foreground hover:border-primary/40 sm:inline-flex"
            >
              <RotateCcw size={13} />
              Clear selection
            </Button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close manual match"
            disabled={isSubmitting}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-border text-muted-foreground transition-colors hover:border-primary/40 hover:bg-primary/10 hover:text-foreground disabled:opacity-50"
          >
            <X size={16} />
          </button>
        </div>
      </div>

      <div className="flex border-b border-border bg-surface px-4 sm:hidden">
        <MobileTabButton
          active={mobileTab === "dreams"}
          onClick={() => setMobileTab("dreams")}
        >
          Dreams
        </MobileTabButton>
        <MobileTabButton
          active={mobileTab === "gives"}
          onClick={() => setMobileTab("gives")}
        >
          Gives
        </MobileTabButton>
      </div>

      {error && (
        <div className="mx-4 mt-3 flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive sm:mx-7">
          <AlertCircle size={15} className="shrink-0" />
          {error}
        </div>
      )}

      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        {isLoading ? (
          <LoadingState />
        ) : isError ? (
          <ErrorState
            message={
              loadError instanceof Error
                ? loadError.message
                : "Manual matching data could not be loaded."
            }
          />
        ) : (
          <>
            <MatchPanel
              side="dream"
              title="Dreams"
              count={visibleDreams.length}
              prompt={dreamPrompt(anchor, selectedCount, anchoredGive)}
              search={dreamSearch}
              setSearch={setDreamSearch}
              activeOnMobile={mobileTab === "dreams"}
            >
              {visibleDreams.length === 0 ? (
                <EmptyList label="No dreams match your filter." />
              ) : (
                <div className="flex flex-col gap-2.5">
                  {visibleDreams.map((dream) => {
                    const disabledState = dreamDisabledState(dream);
                    return (
                      <MatchCard
                        key={dream.id}
                        item={dream}
                        kind="dream"
                        isAnchor={
                          anchor?.side === "dream" && anchor.id === dream.id
                        }
                        isSelected={
                          anchor?.side === "give" &&
                          selectedOpposite.has(dream.id)
                        }
                        isOppositePanel={anchor?.side === "give"}
                        disabledState={disabledState}
                        isExpanded={expandedIds.has(dream.id)}
                        onToggleExpanded={() => toggleExpanded(dream.id)}
                        onClick={() => handleDreamClick(dream)}
                      />
                    );
                  })}
                </div>
              )}
            </MatchPanel>

            <MatchPanel
              side="give"
              title="Gives"
              count={visibleGives.length}
              prompt={givePrompt(anchor, selectedCount, anchoredDream)}
              search={giveSearch}
              setSearch={setGiveSearch}
              activeOnMobile={mobileTab === "gives"}
            >
              {visibleGives.length === 0 ? (
                <EmptyList label="No gives match your filter." />
              ) : (
                <div className="flex flex-col gap-2.5">
                  {visibleGives.map((give) => {
                    const disabledState = giveDisabledState(give);
                    return (
                      <MatchCard
                        key={give.id}
                        item={give}
                        kind="give"
                        isAnchor={
                          anchor?.side === "give" && anchor.id === give.id
                        }
                        isSelected={
                          anchor?.side === "dream" &&
                          selectedOpposite.has(give.id)
                        }
                        isOppositePanel={anchor?.side === "dream"}
                        disabledState={disabledState}
                        isExpanded={expandedIds.has(give.id)}
                        onToggleExpanded={() => toggleExpanded(give.id)}
                        onClick={() => handleGiveClick(give)}
                      />
                    );
                  })}
                </div>
              )}
            </MatchPanel>

            <ActionBar
              count={selectedCount}
              visible={isReady}
              disabled={isSubmitting}
              onClear={resetSelection}
              onCreate={handleCreate}
            />
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}

function dreamPrompt(
  anchor: AnchorState | null,
  selectedCount: number,
  anchoredGive: ManualMatchItem | null,
): string {
  if (!anchor) return "Select a dream to anchor on";
  if (anchor.side === "dream") return "Now pick gives on the right";
  if (selectedCount > 0) return `${selectedCount} selected`;
  const firstName = anchoredGive?.attendeeName.split(" ")[0] ?? "this giver";
  return `Pick dreams that match ${firstName}'s give`;
}

function givePrompt(
  anchor: AnchorState | null,
  selectedCount: number,
  anchoredDream: ManualMatchItem | null,
): string {
  if (!anchor) return "Or select a give to anchor on";
  if (anchor.side === "give") return "Now pick dreams on the left";
  if (selectedCount > 0) return `${selectedCount} selected`;
  const firstName = anchoredDream?.attendeeName.split(" ")[0] ?? "this dreamer";
  return `Pick gives that match ${firstName}'s dream`;
}

function MobileTabButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}): React.ReactElement {
  return (
    <button
      type="button"
      onClick={onClick}
      className={[
        "border-b-2 px-5 py-3 text-sm font-semibold transition-colors",
        active
          ? "border-primary text-primary"
          : "border-transparent text-muted-foreground",
      ].join(" ")}
    >
      {children}
    </button>
  );
}

function MatchPanel({
  side,
  title,
  count,
  prompt,
  search,
  setSearch,
  activeOnMobile,
  children,
}: {
  side: AnchorSide;
  title: string;
  count: number;
  prompt: string;
  search: string;
  setSearch: (value: string) => void;
  activeOnMobile: boolean;
  children: React.ReactNode;
}): React.ReactElement {
  return (
    <section
      className={[
        "min-w-0 flex-1 flex-col overflow-hidden",
        side === "dream" ? "border-r border-border" : "",
        activeOnMobile ? "flex" : "hidden sm:flex",
      ].join(" ")}
    >
      <div className="shrink-0 border-b border-border bg-surface px-4 py-3 sm:px-5 sm:py-4">
        <div className="mb-2.5 flex items-baseline justify-between gap-3">
          <h3 className="font-serif text-base font-bold text-foreground">
            {title}
            <span className="ml-2 font-sans text-[11px] font-normal text-muted-foreground">
              {count} showing
            </span>
          </h3>
          <span className="truncate text-xs font-medium text-muted-foreground">
            {prompt}
          </span>
        </div>
        <div className="flex items-center gap-2 rounded-sm border border-border bg-surface px-3 py-2 transition-colors focus-within:border-primary/50 focus-within:ring-2 focus-within:ring-primary/15">
          <Search size={14} className="shrink-0 text-muted-foreground" />
          <input
            type="text"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={`Filter ${title.toLowerCase()}...`}
            className="min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground/60"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              aria-label={`Clear ${title.toLowerCase()} filter`}
              className="text-muted-foreground hover:text-foreground"
            >
              <X size={13} />
            </button>
          )}
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-28 pt-3 sm:px-4">
        {children}
      </div>
    </section>
  );
}

function MatchCard({
  item,
  kind,
  isAnchor,
  isSelected,
  isOppositePanel,
  disabledState,
  isExpanded,
  onToggleExpanded,
  onClick,
}: {
  item: ManualMatchItem;
  kind: AnchorSide;
  isAnchor: boolean;
  isSelected: boolean;
  isOppositePanel: boolean;
  disabledState: DisabledState;
  isExpanded: boolean;
  onToggleExpanded: () => void;
  onClick: () => void;
}): React.ReactElement {
  const disabledLabel = reasonLabel(disabledState.reason);
  const interactive = !disabledState.disabled;
  const canExpand = item.text.length > 150;

  function preventPressSelection(event: React.MouseEvent<HTMLDivElement>) {
    if (!interactive) return;
    event.preventDefault();
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (!interactive) return;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onClick();
    }
  }

  return (
    // biome-ignore lint/a11y/useSemanticElements: The card contains an inner More/Less button, so the shell cannot be a semantic button.
    <div
      role="button"
      tabIndex={interactive ? 0 : -1}
      aria-disabled={!interactive}
      onClick={interactive ? onClick : undefined}
      onMouseDown={preventPressSelection}
      onKeyDown={handleKeyDown}
      draggable={false}
      style={{
        WebkitTapHighlightColor: "transparent",
        WebkitUserSelect: "none",
        userSelect: "none",
      }}
      className={[
        "group relative w-full select-none rounded-lg bg-surface px-4 py-3.5 text-left shadow-sm transition-all",
        "border border-border focus:outline-none focus:ring-2 focus:ring-primary/30",
        isAnchor || isSelected
          ? "border-primary bg-primary/[0.04] shadow-[0_0_0_2px_var(--primary-tint-bd)] active:bg-primary/[0.04]"
          : "hover:border-primary/50 hover:shadow-md active:bg-primary/[0.02]",
        isAnchor || isSelected ? "border-l-4" : "border-l",
        disabledState.disabled
          ? "cursor-not-allowed opacity-45"
          : "cursor-pointer",
      ].join(" ")}
    >
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <span className="inline-flex rounded bg-primary/10 px-2 py-1 text-[10px] font-bold uppercase tracking-widest text-primary">
          {item.category ?? (kind === "dream" ? "Dream" : "Give")}
        </span>
        <div className="flex items-center gap-2">
          {disabledLabel && (
            <span className="rounded bg-surface-3 px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              {disabledLabel}
            </span>
          )}
          {isAnchor && (
            <span className="text-[10px] font-bold uppercase tracking-widest text-primary">
              Anchor
            </span>
          )}
          {isOppositePanel && interactive && (
            <span
              className={[
                "flex h-5 w-5 items-center justify-center rounded border transition-colors",
                isSelected
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-transparent group-hover:border-primary",
              ].join(" ")}
              aria-hidden="true"
            >
              {isSelected && <Check size={12} />}
            </span>
          )}
        </div>
      </div>

      <p
        className={[
          "mb-2 font-serif text-sm italic leading-relaxed text-foreground",
          isExpanded ? "" : "line-clamp-3",
        ].join(" ")}
      >
        &ldquo;{item.text}&rdquo;
      </p>
      {canExpand && (
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            onToggleExpanded();
          }}
          className="mb-3 text-xs font-semibold text-primary hover:underline"
        >
          {isExpanded ? "Less" : "More"}
        </button>
      )}

      <div className="flex min-w-0 items-center gap-2">
        <Avatar
          photoUrl={item.avatarUrl}
          name={item.attendeeName}
          email={item.attendeeEmail}
          size="sm"
        />
        <div className="min-w-0">
          <p className="truncate text-xs font-semibold text-foreground">
            {item.attendeeName}
          </p>
          <p className="truncate text-[11px] text-muted-foreground">
            {item.attendeeEmail}
          </p>
        </div>
      </div>
    </div>
  );
}

function ActionBar({
  count,
  visible,
  disabled,
  onClear,
  onCreate,
}: {
  count: number;
  visible: boolean;
  disabled: boolean;
  onClear: () => void;
  onCreate: () => void;
}): React.ReactElement {
  return (
    <div
      className={[
        "pointer-events-none absolute inset-x-0 bottom-0 z-10 flex justify-center px-4 pb-5 pt-12",
        "bg-gradient-to-t from-background via-background to-transparent transition-transform duration-300",
        visible ? "translate-y-0" : "translate-y-full",
      ].join(" ")}
    >
      <div className="pointer-events-auto flex flex-col items-center">
        <Button
          variant="primary"
          size="md"
          onClick={onCreate}
          disabled={disabled}
          className="gap-2 rounded-sm px-8 shadow-[0_8px_22px_var(--primary-tint-bd)]"
        >
          {disabled ? (
            <Loader2 size={16} className="animate-spin" />
          ) : (
            <Sparkles size={16} />
          )}
          {count === 1 ? "Create match" : `Create ${count} matches`}
        </Button>
        <div className="mt-2 flex items-center gap-3 text-xs text-muted-foreground">
          <span>Both people will be notified.</span>
          <button
            type="button"
            onClick={onClear}
            disabled={disabled}
            className="font-semibold underline underline-offset-2 hover:text-foreground disabled:opacity-50"
          >
            Clear
          </button>
        </div>
      </div>
    </div>
  );
}

function LoadingState(): React.ReactElement {
  return (
    <div className="flex flex-1 items-center justify-center">
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 size={16} className="animate-spin text-primary" />
        Loading Dreams and Gives...
      </div>
    </div>
  );
}

function ErrorState({ message }: { message: string }): React.ReactElement {
  return (
    <div className="flex flex-1 items-center justify-center px-6 text-center">
      <div className="max-w-md rounded-xl border border-destructive/30 bg-surface p-6">
        <AlertCircle size={22} className="mx-auto mb-3 text-destructive" />
        <p className="text-sm font-medium text-foreground">
          Manual matching could not load.
        </p>
        <p className="mt-1 text-sm text-muted-foreground">{message}</p>
      </div>
    </div>
  );
}

function EmptyList({ label }: { label: string }): React.ReactElement {
  return (
    <div className="py-12 text-center text-sm italic text-muted-foreground">
      {label}
    </div>
  );
}
