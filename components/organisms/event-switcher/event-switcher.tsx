"use client";

/**
 * The event switcher at the top of the organizer sidebar. It shows the event
 * being looked at and, on a click or tap, opens a searchable menu of every
 * event the organizer runs, so they can jump between events without scrolling
 * the sidebar. Choosing an event keeps the page they were on: from one event's
 * Analytics to another event's Analytics. Events are listed last opened
 * first, and each one shows its status in colour: green when active, red when
 * closed, grey for a draft.
 *
 * The menu is fixed-position, so the sidebar's own scrolling never clips it.
 */

import { Check, ChevronsUpDown, Plus, Search } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";

import { eventSwitcher as copy } from "@/lib/copy/organizer-shell";
import {
  markEventOpened,
  type RecentEvents,
  sortByRecent,
} from "@/lib/organizer/recent-events";
import {
  type EventStatusView,
  resolveStatus,
} from "@/lib/organizer/vocabulary";
import type { Event } from "@/types/entities";

const MENU_WIDTH = 320;

/** Green for active, red for closed, grey for a draft. */
const STATUS_TONE: Record<EventStatusView, { dot: string; text: string }> = {
  open: { dot: "bg-success-fg", text: "text-success-fg" },
  archived: { dot: "bg-danger-fg", text: "text-danger-fg" },
  draft: { dot: "bg-text-faint", text: "text-muted-foreground" },
};

/** An event's status as a coloured dot and word. */
function StatusLine({ status }: { status: EventStatusView }) {
  const tone = STATUS_TONE[status];
  return (
    <span
      className={`mt-1 flex items-center gap-1.5 text-[12px] font-medium ${tone.text}`}
    >
      <span
        aria-hidden="true"
        className={`inline-block h-2 w-2 shrink-0 rounded-full ${tone.dot}`}
      />
      {copy.status[status]}
    </span>
  );
}

function Mark({ name, size = 32 }: { name: string; size?: number }) {
  return (
    <span
      aria-hidden="true"
      style={{ width: size, height: size, fontSize: size * 0.44 }}
      className="inline-flex shrink-0 items-center justify-center rounded-full bg-primary font-display text-primary-foreground"
    >
      {name.trim().charAt(0).toUpperCase() || "E"}
    </span>
  );
}

export function EventSwitcher({
  event,
  events,
  hrefFor,
}: {
  /** The event being looked at. */
  event: Event;
  /** Every event the organizer runs. */
  events: Event[];
  /** Where an event's link goes, keeping the current page. */
  hrefFor: (eventId: string) => string;
}): React.ReactElement {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listId = useId();
  const status = resolveStatus(event.status);
  const [recent, setRecent] = useState<RecentEvents>({});

  // Opening an event's pages counts as opening it.
  useEffect(() => {
    setRecent(markEventOpened(event.id));
  }, [event.id]);

  const flat = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matches = events.filter(
      (e) =>
        !q ||
        e.name.toLowerCase().includes(q) ||
        (e.location ?? "").toLowerCase().includes(q) ||
        (e.hostName ?? "").toLowerCase().includes(q),
    );
    return sortByRecent(matches, recent);
  }, [events, query, recent]);

  // Place the menu beside the trigger, inside the window.
  const place = useCallback(() => {
    const rect = triggerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const left = Math.min(rect.left, window.innerWidth - MENU_WIDTH - 12);
    setPos({ top: rect.bottom + 8, left: Math.max(12, left) });
  }, []);

  const openMenu = () => {
    place();
    setQuery("");
    setActive(0);
    setOpen(true);
  };
  const close = (focusTrigger = true) => {
    setOpen(false);
    if (focusTrigger) triggerRef.current?.focus();
  };

  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!menuRef.current?.contains(t) && !triggerRef.current?.contains(t))
        setOpen(false);
    };
    const onMove = () => place();
    document.addEventListener("mousedown", onDown);
    window.addEventListener("resize", onMove);
    window.addEventListener("scroll", onMove, true);
    return () => {
      document.removeEventListener("mousedown", onDown);
      window.removeEventListener("resize", onMove);
      window.removeEventListener("scroll", onMove, true);
    };
  }, [open, place]);

  // Keep the highlighted row in range as the search narrows.
  useEffect(() => {
    setActive((a) => Math.min(a, Math.max(0, flat.length - 1)));
  }, [flat.length]);

  const go = (target: Event) => {
    close(false);
    if (target.id !== event.id) router.push(hrefFor(target.id));
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      e.preventDefault();
      close();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => Math.min(flat.length - 1, a + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(0, a - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      const target = flat[active];
      if (target) go(target);
    }
  };

  useEffect(() => {
    if (!open) return;
    menuRef.current
      ?.querySelector<HTMLElement>(`[data-index="${active}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }, [active, open]);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => (open ? close() : openMenu())}
        onKeyDown={(e) => {
          if (!open && (e.key === "ArrowDown" || e.key === "Enter")) {
            e.preventDefault();
            openMenu();
          }
        }}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={copy.triggerLabel(event.name)}
        className={`group grid w-full grid-cols-[32px_minmax(0,1fr)_16px] items-start gap-x-3 rounded-lg border bg-background px-3 py-3 text-left transition-colors duration-200 ${open ? "border-primary" : "border-border hover:border-primary"}`}
      >
        <Mark name={event.name} />
        <span className="min-w-0">
          <span
            title={event.name}
            className="line-clamp-3 break-words font-display text-[16px] leading-[1.25] text-heading"
          >
            {event.name}
          </span>
          <StatusLine status={status} />
        </span>
        <ChevronsUpDown
          size={16}
          aria-hidden="true"
          className="mt-1 text-muted-foreground transition-colors group-hover:text-foreground"
        />
      </button>

      {open && pos ? (
        <div
          ref={menuRef}
          role="dialog"
          aria-label={copy.menuLabel}
          onKeyDown={onKeyDown}
          style={{ top: pos.top, left: pos.left, width: MENU_WIDTH }}
          className="fixed z-50 overflow-hidden rounded-lg border border-border bg-surface shadow-[0_18px_48px_rgba(27,21,23,0.16)] motion-safe:animate-in motion-safe:fade-in motion-safe:zoom-in-95 motion-safe:duration-150"
        >
          <div className="flex items-center gap-2 border-b border-border px-3">
            <Search
              size={15}
              aria-hidden="true"
              className="shrink-0 text-muted-foreground"
            />
            <input
              ref={inputRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={copy.searchPlaceholder}
              aria-label={copy.searchPlaceholder}
              aria-controls={listId}
              aria-activedescendant={
                flat[active] ? `${listId}-${flat[active].id}` : undefined
              }
              className="h-11 min-w-0 flex-1 bg-transparent text-[14px] text-foreground placeholder:text-text-faint focus:outline-none"
            />
          </div>

          <div
            id={listId}
            role="listbox"
            aria-label={copy.menuLabel}
            className="max-h-[min(60vh,420px)] overflow-y-auto py-2"
          >
            {flat.length === 0 ? (
              <p className="px-4 py-6 text-center text-[13px] text-muted-foreground">
                {copy.noResults(query.trim())}
              </p>
            ) : (
              <>
                <p className="px-4 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-text-faint">
                  {query.trim() ? copy.resultsHeading : copy.recentHeading}
                </p>
                {flat.map((item, i) => {
                  const current = item.id === event.id;
                  return (
                    <div
                      key={item.id}
                      id={`${listId}-${item.id}`}
                      role="option"
                      tabIndex={-1}
                      aria-selected={current}
                      data-index={i}
                      onMouseEnter={() => setActive(i)}
                      onClick={() => go(item)}
                      onKeyDown={() => {}}
                      className={`mx-2 flex cursor-pointer items-center gap-3 rounded-md px-2 py-2 ${i === active ? "bg-hover" : ""}`}
                    >
                      <Mark name={item.name} size={28} />
                      <span className="min-w-0 flex-1">
                        <span
                          className={`block truncate text-[14px] text-foreground ${current ? "font-semibold" : ""}`}
                        >
                          {item.name}
                        </span>
                        <StatusLine status={resolveStatus(item.status)} />
                      </span>
                      {current ? (
                        <Check
                          size={15}
                          aria-label={copy.current}
                          className="shrink-0 text-primary"
                        />
                      ) : null}
                    </div>
                  );
                })}
              </>
            )}
          </div>

          <div className="flex items-center justify-between gap-2 border-t border-border px-3 py-2">
            <Link
              href="/dashboard"
              onClick={() => close(false)}
              className="rounded-full px-2.5 py-1.5 text-[13px] font-medium text-foreground hover:bg-hover"
            >
              {copy.allEvents}
            </Link>
            <Link
              href="/dashboard?new=1"
              onClick={() => close(false)}
              className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-[13px] font-medium text-primary hover:bg-primary-tint"
            >
              <Plus size={14} aria-hidden="true" />
              {copy.newEvent}
            </Link>
          </div>
        </div>
      ) : null}
    </>
  );
}
