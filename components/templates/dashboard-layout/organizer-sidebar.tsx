"use client";

import {
  CalendarDays,
  LayoutGrid,
  LifeBuoy,
  Plus,
  UserRound,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { ThemeToggle } from "@/components/atoms/theme-toggle/theme-toggle";
import { AccountMenu } from "@/components/organisms/dashboard-navbar/account-menu";
import { EventSwitcher } from "@/components/organisms/event-switcher/event-switcher";
import {
  EVENT_PAGES,
  type EventHeaderTab,
} from "@/components/organisms/organizer-event-header/organizer-event-header";
import { organizerShell as copy } from "@/lib/copy/organizer-shell";
import { useAuth } from "@/lib/hooks/use-auth";
import { useEvent, useEventsByOrganizer } from "@/lib/hooks/use-events";

/** How many events the sidebar lists before it points to the full list. */
const MAX_EVENTS = 8;

/** The event a dashboard path belongs to, if any. */
function eventIdFromPath(pathname: string): string | null {
  const match = pathname.match(/^\/dashboard\/events\/([^/]+)/);
  return match ? match[1] : null;
}

/** Which of the event's pages a path is on. */
function eventPageFromPath(
  pathname: string,
  eventId: string,
): EventHeaderTab | null {
  const base = `/dashboard/events/${eventId}`;
  if (pathname === base) return "overview";
  for (const page of EVENT_PAGES) {
    if (page.id !== "overview" && pathname === page.href(eventId))
      return page.id;
  }
  return null;
}

const linkBase =
  "flex min-h-11 items-center gap-3 rounded-full px-3 text-[14px] transition-colors";
const linkIdle = "text-muted-foreground hover:bg-hover hover:text-foreground";
const linkActive = "bg-primary-tint font-semibold text-primary";

function NavLink({
  href,
  active,
  children,
}: {
  href: string;
  active: boolean;
  children: React.ReactNode;
}): React.ReactElement {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`${linkBase} ${active ? linkActive : linkIdle}`}
    >
      {children}
    </Link>
  );
}

function Heading({ children }: { children: React.ReactNode }) {
  return (
    <p className="px-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
      {children}
    </p>
  );
}

/**
 * The organizer's left column on large screens, laid out like the
 * live.dream.inc workspace: wordmark and role, the open event's pages, the
 * organization links, the organizer's events, and their account at the foot.
 * Smaller screens keep the page headers, which carry the same links.
 */
export function OrganizerSidebar(): React.ReactElement {
  const pathname = usePathname();
  const { user } = useAuth();
  const { data: events = [] } = useEventsByOrganizer(user?.id);
  const eventId = eventIdFromPath(pathname);
  const { data: event } = useEvent(eventId ?? undefined);
  const currentPage = eventId ? eventPageFromPath(pathname, eventId) : null;
  const shown = events.slice(0, MAX_EVENTS);
  const hidden = events.length - shown.length;

  return (
    <aside className="hidden w-[240px] shrink-0 flex-col overflow-y-auto border-r border-border bg-surface px-4 py-6 lg:flex">
      <div className="px-3">
        <Link
          href="/dashboard"
          aria-label={copy.homeLabel}
          className="inline-flex min-h-11 items-center"
        >
          {/* biome-ignore lint/performance/noImgElement: static SVG wordmark */}
          <img
            src="/brand/wordmark/logo-dark.svg"
            alt={copy.wordmarkAlt}
            className="h-8 w-auto dark:hidden"
          />
          {/* biome-ignore lint/performance/noImgElement: static SVG wordmark */}
          <img
            src="/brand/wordmark/logo-light.svg"
            alt={copy.wordmarkAlt}
            className="hidden h-8 w-auto dark:block"
          />
        </Link>
        <p className="mt-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
          {copy.role}
        </p>
      </div>

      {eventId && event ? (
        <section className="mt-8 flex flex-col gap-2">
          <Heading>{copy.eventHeading}</Heading>
          <EventSwitcher
            event={event}
            events={events.length > 0 ? events : [event]}
            hrefFor={(id) => {
              const page = EVENT_PAGES.find((p) => p.id === currentPage);
              return page ? page.href(id) : `/dashboard/events/${id}`;
            }}
          />
          <nav aria-label={copy.eventNav} className="mt-2 flex flex-col gap-1">
            {EVENT_PAGES.map((page) => {
              const Icon = page.icon;
              return (
                <NavLink
                  key={page.id}
                  href={page.href(eventId)}
                  active={page.id === currentPage}
                >
                  <Icon size={17} />
                  <span className="flex-1">{page.label}</span>
                </NavLink>
              );
            })}
          </nav>
        </section>
      ) : null}

      <section className="mt-8 flex flex-col gap-2">
        <Heading>{copy.organizationHeading}</Heading>
        <nav aria-label={copy.organizationNav} className="flex flex-col gap-1">
          <NavLink href="/dashboard" active={pathname === "/dashboard"}>
            <LayoutGrid size={17} />
            <span className="flex-1">{copy.links.events}</span>
          </NavLink>
          <NavLink href="/dashboard?new=1" active={false}>
            <Plus size={17} />
            <span className="flex-1">{copy.links.newEvent}</span>
          </NavLink>
          <NavLink
            href="/dashboard/account"
            active={pathname === "/dashboard/account"}
          >
            <UserRound size={17} />
            <span className="flex-1">{copy.links.account}</span>
          </NavLink>
          <NavLink href="/contact?topic=support" active={false}>
            <LifeBuoy size={17} />
            <span className="flex-1">{copy.links.help}</span>
          </NavLink>
        </nav>
      </section>

      {/* Inside an event the switcher above lists every event. */}
      {!eventId && shown.length > 0 ? (
        <section className="mt-8 flex flex-col gap-2">
          <Heading>{copy.eventsHeading}</Heading>
          <nav aria-label={copy.eventsNav} className="flex flex-col gap-1">
            {shown.map((item) => (
              <NavLink
                key={item.id}
                href={`/dashboard/events/${item.id}`}
                active={item.id === eventId}
              >
                <CalendarDays size={17} className="shrink-0" />
                <span className="min-w-0 flex-1 truncate">{item.name}</span>
              </NavLink>
            ))}
            {hidden > 0 ? (
              <Link
                href="/dashboard"
                className="px-3 py-2 text-[13px] text-muted-foreground hover:text-foreground"
              >
                {copy.moreEvents(hidden)}
              </Link>
            ) : null}
          </nav>
        </section>
      ) : null}

      <div className="mt-auto flex items-center justify-between gap-2 pt-8">
        <AccountMenu placement="above" />
        <ThemeToggle />
      </div>
    </aside>
  );
}
