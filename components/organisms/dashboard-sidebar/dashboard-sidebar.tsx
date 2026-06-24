"use client";

import {
  Activity,
  ArrowLeftRight,
  Heart,
  Info,
  Layers,
  LayoutGrid,
  Plus,
  Sparkles,
  Users,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { Avatar } from "@/components/atoms/avatar";
import { Button } from "@/components/atoms/button/button";
import { EventSelector } from "@/components/molecules/event-selector/event-selector";
import { useAuth } from "@/lib/hooks/use-auth";
import type { Event } from "@/types/entities";

export interface NavItem {
  label: string;
  href: string;
  icon: React.ReactNode;
}

interface DashboardSidebarProps {
  brandName?: string;
  collapsed?: boolean;
  onCreateEvent?: () => void;
  onNavigate?: () => void;
  events: Event[];
  eventsLoading: boolean;
  selectedEvent: Event | null;
  onSelectEvent: (event: Event) => void;
}

/** Event-scoped nav: links built dynamically from the selected event */
function buildEventNav(eventId: string): NavItem[] {
  const base = `/dashboard/events/${eventId}`;
  return [
    { label: "Details", href: base, icon: <Info size={17} /> },
    { label: "Attendees", href: `${base}/members`, icon: <Users size={17} /> },
    { label: "Dreams", href: `${base}/dreams`, icon: <Sparkles size={17} /> },
    { label: "Gives", href: `${base}/gives`, icon: <Heart size={17} /> },
    {
      label: "Matches",
      href: `${base}/matches`,
      icon: <ArrowLeftRight size={17} />,
    },
    {
      label: "Activity",
      href: `${base}/activity`,
      icon: <Activity size={17} />,
    },
  ];
}

/** Top-level nav items always visible */
const TOP_NAV: NavItem[] = [
  { label: "Overview", href: "/dashboard", icon: <LayoutGrid size={17} /> },
];

export function DashboardSidebar({
  brandName = "Dreams",
  collapsed = false,
  onCreateEvent,
  onNavigate,
  events,
  eventsLoading,
  selectedEvent,
  onSelectEvent,
}: DashboardSidebarProps): React.ReactElement {
  const pathname = usePathname();
  const { user, profile, signOut } = useAuth();

  const eventNavItems = selectedEvent ? buildEventNav(selectedEvent.id) : [];

  const renderNavItem = (item: NavItem, exact = false) => {
    const isActive = exact
      ? pathname === item.href
      : pathname === item.href || pathname === `${item.href}/`;
    return (
      <Link
        key={item.href}
        href={item.href}
        onClick={onNavigate}
        className={[
          "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-200",
          collapsed ? "justify-center" : "",
          isActive
            ? "bg-primary/15 text-primary border border-primary/20"
            : "text-muted-foreground hover:text-foreground hover:bg-black/5 border border-transparent",
        ].join(" ")}
        title={collapsed ? item.label : undefined}
      >
        <span className="shrink-0">{item.icon}</span>
        {!collapsed && <span>{item.label}</span>}
      </Link>
    );
  };

  return (
    <aside
      className={[
        "flex flex-col min-h-screen border-r border-border bg-white transition-all duration-300",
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
        <span className="w-8 h-8 rounded-lg bg-primary/20 flex items-center justify-center shrink-0 text-primary">
          <Layers size={16} />
        </span>
        {!collapsed && (
          <span className="text-lg font-bold tracking-tight bg-gradient-to-r from-primary via-[#fb923c] to-foreground bg-clip-text text-transparent">
            {brandName}
          </span>
        )}
      </div>

      {/* ── Navigation ───────────────────────────────────────── */}
      <nav
        className="flex-1 py-3 px-3 space-y-0.5 overflow-y-auto"
        aria-label="Sidebar navigation"
      >
        {/* Top-level nav — Overview sits directly under the logo */}
        {TOP_NAV.map((item) => renderNavItem(item, true))}

        {/* Event-scoped section — selector lives under the Event subtitle */}
        {!collapsed && (
          <>
            <div className="pt-4 pb-1.5 px-3">
              <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
                Event
              </p>
            </div>
            <div className="flex items-center gap-1 pr-0 pb-1">
              <div className="flex-1 min-w-0">
                <EventSelector
                  events={events}
                  selectedEvent={selectedEvent}
                  onSelect={onSelectEvent}
                  loading={eventsLoading}
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  onNavigate?.();
                  onCreateEvent?.();
                }}
                title="Create new event"
                className="shrink-0 w-8 h-8 rounded-lg flex items-center justify-center text-muted-foreground hover:text-primary hover:bg-primary/10 border border-transparent hover:border-primary/20 transition-all duration-200"
              >
                <Plus size={16} />
              </button>
            </div>
            {selectedEvent &&
              eventNavItems.map((item) => renderNavItem(item, true))}
          </>
        )}
      </nav>

      {/* ── User pill ────────────────────────────────────────── */}
      <div className="px-4 py-4 border-t border-border">
        {collapsed ? (
          <div className="flex justify-center">
            <Avatar
              photoUrl={profile?.photoUrl}
              name={profile?.name}
              email={user?.email}
              size="sm"
            />
          </div>
        ) : (
          <>
            <div className="flex items-center gap-3 mb-3">
              <Avatar
                photoUrl={profile?.photoUrl}
                name={profile?.name}
                email={user?.email}
                size="sm"
              />
              <div className="flex-1 overflow-hidden">
                <p className="text-xs font-semibold text-foreground truncate">
                  {profile?.name ?? user?.email}
                </p>
                <p className="text-[11px] text-muted-foreground">Organizer</p>
              </div>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={signOut}
              className="w-full"
            >
              Sign Out
            </Button>
          </>
        )}
      </div>
    </aside>
  );
}
