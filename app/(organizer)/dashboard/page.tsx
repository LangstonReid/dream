"use client";

/**
 * Your events.
 *
 * One bar of furniture, a status filter, and a card per event. Cards lead with
 * the reason to open an event, which is suggestions waiting rather than any of
 * the totals.
 */

import { format, parseISO } from "date-fns";
import {
  Archive,
  Link2,
  MoreHorizontal,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/atoms/button";
import { UrlGatedCelebration } from "@/components/atoms/celebration";
import { Modal } from "@/components/atoms/modal";
import { Popover } from "@/components/atoms/popover";
import { StatusPill } from "@/components/atoms/status-pill/status-pill";
import { ThemeToggle } from "@/components/atoms/theme-toggle/theme-toggle";
import { CreateEventModal } from "@/components/organisms/create-event-modal/create-event-modal";
import { AccountMenu } from "@/components/organisms/dashboard-navbar/account-menu";
import { OrganizerActivityWidget } from "@/components/organisms/organizer-activity-widget/organizer-activity-widget";
import { eventsIndex as copy } from "@/lib/copy/dashboard";
import { useAuth } from "@/lib/hooks/use-auth";
import {
  useArchiveEvent,
  useDeleteEvent,
  useEventsByOrganizer,
  useOrganizerEventStats,
} from "@/lib/hooks/use-events";
import {
  EVENT_STATUS_VIEWS,
  type EventStatusView,
  resolveStatus,
  STATUS_META,
} from "@/lib/organizer/vocabulary";
import type { Event } from "@/types/entities";

type Filter = EventStatusView | "all";

const FILTERS: Filter[] = ["all", ...EVENT_STATUS_VIEWS];

async function copyShareLink(eventId: string): Promise<void> {
  const url = `${window.location.origin}/event/${eventId}/join`;
  try {
    await navigator.clipboard.writeText(url);
    toast.success(copy.toast.linkCopied);
  } catch {
    toast.error(copy.toast.linkFailed);
  }
}

function EventsIndex(): React.ReactElement {
  const router = useRouter();
  const { user } = useAuth();
  const {
    data: events = [],
    isLoading,
    isError,
  } = useEventsByOrganizer(user?.id);
  const { data: statsMap } = useOrganizerEventStats(user?.id);
  const { mutate: archiveEvent } = useArchiveEvent();
  const { mutate: deleteEvent, isPending: isDeleting } = useDeleteEvent();

  const [filter, setFilter] = useState<Filter>("all");
  const [createOpen, setCreateOpen] = useState(false);
  const [removing, setRemoving] = useState<Event | null>(null);
  const [typed, setTyped] = useState("");

  const rows = useMemo(
    () => events.map((event) => ({ event, view: resolveStatus(event.status) })),
    [events],
  );

  const counts = useMemo(() => {
    const base: Record<Filter, number> = {
      all: rows.length,
      open: 0,
      draft: 0,
      archived: 0,
    };
    for (const row of rows) base[row.view] += 1;
    return base;
  }, [rows]);

  const visible = rows.filter((row) => filter === "all" || row.view === filter);

  function closeRemoving() {
    setRemoving(null);
    setTyped("");
  }

  function confirmRemoving() {
    if (!removing) return;
    deleteEvent(removing.id, {
      onSuccess: () => toast.success(copy.toast.deleted),
      onError: () => toast.error(copy.toast.deleteFailed),
    });
    closeRemoving();
  }

  return (
    <div className="min-h-screen bg-background">
      <UrlGatedCelebration
        param="welcome"
        title={copy.welcome.title}
        subtitle={copy.welcome.subtitle}
      />

      <header className="sticky top-0 z-30 w-full border-b border-border bg-surface/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center gap-3 px-4 sm:px-6 lg:px-8">
          <span className="shrink-0 text-primary">
            <Sparkles size={22} strokeWidth={2.2} aria-hidden="true" />
          </span>
          <h1 className="flex-1 text-[15px] font-bold text-heading">
            {copy.title}
          </h1>
          <Button size="sm" onClick={() => setCreateOpen(true)}>
            <span className="inline-flex items-center gap-1.5">
              <Plus size={14} aria-hidden="true" />
              {copy.newEvent}
            </span>
          </Button>
          <ThemeToggle />
          <AccountMenu compact />
        </div>
      </header>

      <main className="mx-auto max-w-[1440px] space-y-4 p-4 sm:p-6 lg:p-8">
        <div className="flex flex-wrap gap-1.5">
          {FILTERS.map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setFilter(option)}
              aria-pressed={filter === option}
              className={[
                "rounded-full px-3 py-1.5 text-[12px] font-semibold transition-colors",
                filter === option
                  ? "bg-primary text-primary-foreground"
                  : "bg-surface-2 text-muted-foreground hover:text-foreground",
              ].join(" ")}
            >
              {option === "all" ? copy.filterAll : STATUS_META[option].label} (
              {counts[option]})
            </button>
          ))}
        </div>

        {isLoading ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {[0, 1, 2].map((card) => (
              <div
                key={card}
                className="h-[190px] rounded-lg border border-border bg-surface motion-safe:animate-pulse"
              />
            ))}
          </div>
        ) : isError ? (
          <p className="py-16 text-center text-sm text-danger-fg">
            {copy.loadFailed}
          </p>
        ) : visible.length === 0 ? (
          <div className="rounded-lg border border-border bg-surface px-6 py-14 text-center">
            <p className="text-[14px] text-muted-foreground">
              {filter === "all"
                ? copy.empty
                : copy.emptyFiltered(STATUS_META[filter].label.toLowerCase())}
            </p>
            <Button
              size="sm"
              className="mt-4"
              onClick={() =>
                filter === "all" ? setCreateOpen(true) : setFilter("all")
              }
            >
              {filter === "all" ? copy.newEvent : copy.showAll}
            </Button>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {visible.map(({ event, view }) => {
              const stat = statsMap?.[event.id];
              const waiting = stat?.suggestionsWaiting ?? 0;
              return (
                <article
                  key={event.id}
                  className="group relative flex flex-col rounded-lg border border-border bg-surface p-5 transition-colors hover:border-primary"
                >
                  <div className="flex items-start justify-between gap-2">
                    <StatusPill status={view} />
                    <Popover
                      align="right"
                      width={200}
                      trigger={({ open, toggle }) => (
                        <button
                          type="button"
                          onClick={toggle}
                          aria-expanded={open}
                          aria-haspopup="menu"
                          aria-label={copy.menu.label}
                          className="rounded-sm p-1 text-muted-foreground transition-colors hover:bg-hover hover:text-foreground"
                        >
                          <MoreHorizontal size={16} />
                        </button>
                      )}
                    >
                      {({ close }) => (
                        <div role="menu" className="space-y-0.5">
                          <MenuItem
                            icon={Pencil}
                            label={copy.menu.edit}
                            onSelect={() => {
                              close();
                              router.push(`/dashboard/events/${event.id}`);
                            }}
                          />
                          <MenuItem
                            icon={Link2}
                            label={copy.menu.share}
                            onSelect={() => {
                              close();
                              void copyShareLink(event.id);
                            }}
                          />
                          {view !== "archived" && (
                            <MenuItem
                              icon={Archive}
                              label={copy.menu.archive}
                              onSelect={() => {
                                close();
                                archiveEvent(event.id, {
                                  onSuccess: () =>
                                    toast.success(copy.toast.archived),
                                  onError: () =>
                                    toast.error(copy.toast.archiveFailed),
                                });
                              }}
                            />
                          )}
                          <MenuItem
                            icon={Trash2}
                            label={copy.menu.delete}
                            danger
                            onSelect={() => {
                              close();
                              setRemoving(event);
                            }}
                          />
                        </div>
                      )}
                    </Popover>
                  </div>

                  <Link
                    href={`/dashboard/events/${event.id}`}
                    className="mt-2.5 flex-1"
                  >
                    <h2 className="line-clamp-2 text-[17px] font-bold leading-snug text-heading">
                      {event.name}
                    </h2>
                    <p className="mt-1 text-[13px] text-muted-foreground">
                      {copy.created}{" "}
                      {format(parseISO(event.createdAt), "MMM d, yyyy")}
                      {event.location ? ` · ${event.location}` : ""}
                    </p>
                  </Link>

                  <dl className="mt-4 flex items-center gap-5 border-t border-border pt-3">
                    <Stat
                      label={copy.stats.attendees}
                      value={event.attendeeCount}
                    />
                    <Stat
                      label={copy.stats.connections}
                      value={stat?.connectionsMade}
                    />
                    <Stat
                      label={copy.stats.waiting}
                      value={stat?.suggestionsWaiting}
                    />
                  </dl>

                  {waiting > 0 && (
                    <Link
                      href={`/dashboard/events/${event.id}`}
                      className="mt-3 inline-flex items-center gap-1.5 self-start rounded-sm bg-primary-tint px-2.5 py-1.5 text-[12px] font-semibold text-primary"
                    >
                      <Sparkles size={13} aria-hidden="true" />
                      {copy.suggestionsWaiting(waiting)}
                    </Link>
                  )}
                </article>
              );
            })}
          </div>
        )}

        {!isLoading && !isError && events.length > 0 && (
          <div className="pt-6">
            <OrganizerActivityWidget />
          </div>
        )}
      </main>

      <CreateEventModal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        onSuccess={() => setCreateOpen(false)}
      />

      <Modal
        isOpen={removing !== null}
        onClose={closeRemoving}
        title={copy.remove.title}
      >
        <div className="px-6 py-5">
          <p className="text-[14px] leading-relaxed text-foreground">
            {copy.remove.body}
          </p>
          <label className="mt-4 block">
            <span className="text-[12px] font-semibold text-muted-foreground">
              {copy.remove.confirmLabel}
            </span>
            <input
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              placeholder={removing?.name}
              className="mt-1 w-full rounded-sm border border-border bg-background px-3 py-2 text-[14px] text-foreground placeholder:text-text-faint focus:border-danger-fg focus:outline-none"
            />
          </label>
          <div className="mt-5 flex justify-end gap-2">
            <Button variant="outline" size="sm" onClick={closeRemoving}>
              {copy.remove.cancel}
            </Button>
            <Button
              size="sm"
              disabled={isDeleting || typed.trim() !== removing?.name}
              onClick={confirmRemoving}
              className="bg-danger-fg hover:bg-danger-fg/90"
            >
              {copy.remove.confirm}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

function MenuItem({
  icon: Icon,
  label,
  danger = false,
  onSelect,
}: {
  icon: typeof Pencil;
  label: string;
  danger?: boolean;
  onSelect: () => void;
}): React.ReactElement {
  return (
    <button
      type="button"
      role="menuitem"
      onClick={onSelect}
      className={`flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left text-[13px] transition-colors ${
        danger
          ? "text-danger-fg hover:bg-danger-bg"
          : "text-foreground hover:bg-hover"
      }`}
    >
      <Icon size={14} aria-hidden="true" />
      {label}
    </button>
  );
}

function Stat({
  label,
  value,
}: {
  label: string;
  value: number | undefined;
}): React.ReactElement {
  return (
    <div>
      <dt className="text-[10px] font-bold uppercase tracking-[0.08em] text-text-faint">
        {label}
      </dt>
      <dd className="text-[15px] font-bold tabular-nums text-foreground">
        {value === undefined ? "–" : value.toLocaleString()}
      </dd>
    </div>
  );
}

export default function DashboardPage(): React.ReactElement {
  return <EventsIndex />;
}
