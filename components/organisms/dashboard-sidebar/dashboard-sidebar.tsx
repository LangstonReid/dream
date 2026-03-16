"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { Avatar } from "@/components/atoms/avatar";
import { Button } from "@/components/atoms/button/button";
import { EventSelector } from "@/components/molecules/event-selector/event-selector";
import { useAuth } from "@/lib/hooks/use-auth";
import { useEvents } from "@/lib/hooks/use-events";

export interface NavItem {
  label: string;
  href: string;
  icon: React.ReactNode;
}

interface DashboardSidebarProps {
  brandName?: string;
  collapsed?: boolean;
  onCreateEvent?: () => void;
}

/** Event-scoped nav: links built dynamically from the selected event */
function buildEventNav(eventId: string): NavItem[] {
  const base = `/dashboard/events/${eventId}`;
  return [
    {
      label: "Details",
      href: base,
      icon: (
        <svg
          width='17'
          height='17'
          viewBox='0 0 24 24'
          fill='none'
          stroke='currentColor'
          strokeWidth='2'
          strokeLinecap='round'
          strokeLinejoin='round'
        >
          <circle cx='12' cy='12' r='10' />
          <line x1='12' y1='8' x2='12' y2='12' />
          <line x1='12' y1='16' x2='12.01' y2='16' />
        </svg>
      ),
    },
    {
      label: "Members",
      href: `${base}/members`,
      icon: (
        <svg
          width='17'
          height='17'
          viewBox='0 0 24 24'
          fill='none'
          stroke='currentColor'
          strokeWidth='2'
          strokeLinecap='round'
          strokeLinejoin='round'
        >
          <path d='M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2' />
          <circle cx='9' cy='7' r='4' />
          <path d='M23 21v-2a4 4 0 0 0-3-3.87' />
          <path d='M16 3.13a4 4 0 0 1 0 7.75' />
        </svg>
      ),
    },
    {
      label: "Dreams",
      href: `${base}/dreams`,
      icon: (
        <svg
          width='17'
          height='17'
          viewBox='0 0 24 24'
          fill='none'
          stroke='currentColor'
          strokeWidth='2'
          strokeLinecap='round'
          strokeLinejoin='round'
        >
          <path d='M21.64 3.64a1 1 0 0 0-1.28 0 7 7 0 0 1-9.72 0 1 1 0 0 0-1.28 0A9.91 9.91 0 0 0 2 11a10 10 0 0 0 20 0 9.91 9.91 0 0 0-0.36-7.36z' />
        </svg>
      ),
    },
    {
      label: "Gives",
      href: `${base}/gives`,
      icon: (
        <svg
          width='17'
          height='17'
          viewBox='0 0 24 24'
          fill='none'
          stroke='currentColor'
          strokeWidth='2'
          strokeLinecap='round'
          strokeLinejoin='round'
        >
          <path d='M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z' />
        </svg>
      ),
    },
    {
      label: "Matches",
      href: `${base}/matches`,
      icon: (
        <svg
          width='17'
          height='17'
          viewBox='0 0 24 24'
          fill='none'
          stroke='currentColor'
          strokeWidth='2'
          strokeLinecap='round'
          strokeLinejoin='round'
        >
          <polyline points='16 3 21 3 21 8' />
          <line x1='4' y1='20' x2='21' y2='3' />
          <polyline points='21 16 21 21 16 21' />
          <line x1='15' y1='15' x2='21' y2='21' />
        </svg>
      ),
    },
    {
      label: "Activity",
      href: `${base}/activity`,
      icon: (
        <svg
          width='17'
          height='17'
          viewBox='0 0 24 24'
          fill='none'
          stroke='currentColor'
          strokeWidth='2'
          strokeLinecap='round'
          strokeLinejoin='round'
        >
          <polyline points='22 12 18 12 15 21 9 3 6 12 2 12' />
        </svg>
      ),
    },
  ];
}

/** Top-level nav items always visible */
const TOP_NAV: NavItem[] = [
  {
    label: "Overview",
    href: "/dashboard",
    icon: (
      <svg
        width='17'
        height='17'
        viewBox='0 0 24 24'
        fill='none'
        stroke='currentColor'
        strokeWidth='2'
        strokeLinecap='round'
        strokeLinejoin='round'
      >
        <rect x='3' y='3' width='7' height='7' />
        <rect x='14' y='3' width='7' height='7' />
        <rect x='3' y='14' width='7' height='7' />
        <rect x='14' y='14' width='7' height='7' />
      </svg>
    ),
  },
  {
    label: "All Events",
    href: "/dashboard/events",
    icon: (
      <svg
        width='17'
        height='17'
        viewBox='0 0 24 24'
        fill='none'
        stroke='currentColor'
        strokeWidth='2'
        strokeLinecap='round'
        strokeLinejoin='round'
      >
        <rect x='3' y='4' width='18' height='18' rx='2' />
        <line x1='16' y1='2' x2='16' y2='6' />
        <line x1='8' y1='2' x2='8' y2='6' />
        <line x1='3' y1='10' x2='21' y2='10' />
      </svg>
    ),
  },
];

export function DashboardSidebar({
  brandName = "Dreams",
  collapsed = false,
  onCreateEvent,
}: DashboardSidebarProps): React.ReactElement {
  const pathname = usePathname();
  const { user, signOut } = useAuth();
  const {
    events,
    loading: eventsLoading,
    selectedEvent,
    setSelectedEvent,
  } = useEvents(user?.id);

  const eventNavItems = selectedEvent ? buildEventNav(selectedEvent.id) : [];

  const renderNavItem = (item: NavItem) => {
    const isActive =
      pathname === item.href ||
      (item.href !== "/dashboard" && pathname.startsWith(item.href));
    return (
      <Link
        key={item.href}
        href={item.href}
        className={[
          "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-200",
          collapsed ? "justify-center" : "",
          isActive
            ? "bg-primary/15 text-primary border border-primary/20"
            : "text-muted-foreground hover:text-foreground hover:bg-white/5 border border-transparent",
        ].join(" ")}
        title={collapsed ? item.label : undefined}
      >
        <span className='shrink-0'>{item.icon}</span>
        {!collapsed && <span>{item.label}</span>}
      </Link>
    );
  };

  return (
    <aside
      className={[
        "flex flex-col min-h-screen border-r border-border bg-[#0f0f0f] transition-all duration-300",
        collapsed ? "w-[68px]" : "w-64",
      ].join(" ")}
    >
      {/* ── Logo ──────────────────────────────────────────────── */}
      <div
        className={[
          "px-5 py-5 border-b border-border flex items-center gap-2",
          collapsed ? "justify-center" : "",
        ].join(" ")}
      >
        <span className='w-8 h-8 rounded-lg bg-primary/20 flex items-center justify-center shrink-0'>
          <svg width='16' height='16' viewBox='0 0 24 24' fill='none'>
            <path
              d='M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5'
              stroke='#ed295d'
              strokeWidth='2'
              strokeLinecap='round'
              strokeLinejoin='round'
            />
          </svg>
        </span>
        {!collapsed && (
          <span className='text-lg font-bold tracking-tight bg-gradient-to-r from-primary via-[#ff7a9e] to-white bg-clip-text text-transparent'>
            {brandName}
          </span>
        )}
      </div>

      {/* ── Event Selector ────────────────────────────────────── */}
      {!collapsed && (
        <div className='flex items-center gap-1 pr-3 pt-3'>
          <div className='flex-1 min-w-0'>
            <EventSelector
              events={events}
              selectedEvent={selectedEvent}
              onSelect={setSelectedEvent}
              loading={eventsLoading}
            />
          </div>
          <button
            type='button'
            onClick={onCreateEvent}
            title='Create new event'
            className='shrink-0 w-8 h-8 rounded-lg flex items-center justify-center text-muted-foreground hover:text-primary hover:bg-primary/10 border border-transparent hover:border-primary/20 transition-all duration-200'
          >
            <svg
              width='16'
              height='16'
              viewBox='0 0 24 24'
              fill='none'
              stroke='currentColor'
              strokeWidth='2.5'
              strokeLinecap='round'
              strokeLinejoin='round'
            >
              <line x1='12' y1='5' x2='12' y2='19' />
              <line x1='5' y1='12' x2='19' y2='12' />
            </svg>
          </button>
        </div>
      )}

      {/* ── Navigation ───────────────────────────────────────── */}
      <nav
        className='flex-1 py-2 px-3 space-y-0.5 overflow-y-auto'
        aria-label='Sidebar navigation'
      >
        {/* Top-level nav */}
        {TOP_NAV.map(renderNavItem)}

        {/* Event-scoped section */}
        {!collapsed && selectedEvent && (
          <>
            <div className='pt-4 pb-1.5 px-3'>
              <p className='text-[10px] font-semibold uppercase tracking-widest text-muted-foreground'>
                Event
              </p>
            </div>
            {eventNavItems.map(renderNavItem)}
          </>
        )}
      </nav>

      {/* ── User pill ────────────────────────────────────────── */}
      <div className='px-4 py-4 border-t border-border'>
        {collapsed ? (
          <div className='flex justify-center'>
            <Avatar email={user?.email} size='sm' />
          </div>
        ) : (
          <>
            <div className='flex items-center gap-3 mb-3'>
              <Avatar email={user?.email} size='sm' />
              <div className='flex-1 overflow-hidden'>
                <p className='text-xs font-semibold text-foreground truncate'>
                  {user?.email}
                </p>
                <p className='text-[11px] text-muted-foreground'>Organizer</p>
              </div>
            </div>
            <Button
              variant='outline'
              size='sm'
              onClick={signOut}
              className='w-full'
            >
              Sign Out
            </Button>
          </>
        )}
      </div>
    </aside>
  );
}
