"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { LayoutGrid, Users, Calendar, Building2, Settings, Mail } from "lucide-react";

import { Button } from "@/components/atoms/button/button";
import { useAuth } from "@/lib/hooks/use-auth";

// ─── Dummy data ─────────────────────────────────────────────────────────────

const STATS = [
  { label: "Total Users", value: "2,548", change: "+12%", up: true },
  { label: "Active Events", value: "34", change: "+5", up: true },
  { label: "Total Matches", value: "891", change: "+8%", up: true },
  { label: "Active Tenants", value: "12", change: "-1", up: false },
];

const RECENT_USERS = [
  {
    name: "Alice Johnson",
    email: "alice@example.com",
    role: "organizer",
    status: "active",
  },
  {
    name: "Bob Smith",
    email: "bob@example.com",
    role: "attendee",
    status: "active",
  },
  {
    name: "Carlos Mendes",
    email: "carlos@example.com",
    role: "organizer",
    status: "inactive",
  },
  {
    name: "Diana Prince",
    email: "diana@example.com",
    role: "event_admin",
    status: "active",
  },
  {
    name: "Ethan Zhao",
    email: "ethan@example.com",
    role: "attendee",
    status: "active",
  },
];

const RECENT_EVENTS = [
  {
    name: "Dream Summit 2026",
    tenant: "Acme Corp",
    status: "active",
    attendees: 120,
  },
  {
    name: "Startup Mixer",
    tenant: "Launchpad Inc",
    status: "draft",
    attendees: 45,
  },
  {
    name: "Creative Minds",
    tenant: "Acme Corp",
    status: "archived",
    attendees: 200,
  },
  {
    name: "Tech Catalyst",
    tenant: "Velocity Ventures",
    status: "active",
    attendees: 85,
  },
];

const RECENT_ACTIVITY = [
  { actor: "Alice Johnson", action: "created event", target: "Dream Summit 2026", time: "2m ago", type: "event" },
  { actor: "Carlos Mendes", action: "sent 14 invites to", target: "Startup Mixer", time: "18m ago", type: "invite" },
  { actor: "Alice Johnson", action: "sent 3 invites to", target: "Dream Summit 2026", time: "1h ago", type: "invite" },
  { actor: "Diana Prince", action: "created event", target: "Creative Minds", time: "3h ago", type: "event" },
  { actor: "Ethan Zhao", action: "created event", target: "Tech Catalyst", time: "5h ago", type: "event" },
  { actor: "Bob Smith", action: "sent 7 invites to", target: "Tech Catalyst", time: "6h ago", type: "invite" },
];

const NAV_ITEMS = [
  { label: "Overview", icon: LayoutGrid, id: "overview" },
  { label: "Users", icon: Users, id: "users" },
  { label: "Events", icon: Calendar, id: "events" },
  { label: "Tenants", icon: Building2, id: "tenants" },
  { label: "Settings", icon: Settings, id: "settings" },
];

// ─── Helper ──────────────────────────────────────────────────────────────────

function roleBadge(role: string) {
  const map: Record<string, string> = {
    super_admin: "bg-purple-500/20 text-purple-400 border-purple-500/30",
    organizer: "bg-primary/20 text-primary border-primary/30",
    event_admin: "bg-blue-500/20 text-blue-400 border-blue-500/30",
    attendee: "bg-muted/40 text-muted-foreground border-border",
  };
  return map[role] ?? "bg-muted/40 text-muted-foreground border-border";
}

function statusDot(status: string) {
  return status === "active"
    ? "bg-green-500"
    : status === "draft"
      ? "bg-yellow-500"
      : "bg-zinc-500";
}

// ─── Page ────────────────────────────────────────────────────────────────────

export default function AdminPage(): React.ReactElement {
  const { user, loading, signOut } = useAuth();
  const router = useRouter();
  const [activeNav, setActiveNav] = useState("overview");

  if (loading) {
    return (
      <div className='min-h-screen bg-background flex items-center justify-center'>
        <span className='text-muted-foreground text-sm animate-pulse'>
          Loading…
        </span>
      </div>
    );
  }

  if (!user) {
    router.replace("/login");
    return <></>;
  }

  return (
    <div className='min-h-screen bg-background text-foreground flex'>
      {/* ── Sidebar ─────────────────────────────────────────────── */}
      <aside className='w-64 shrink-0 border-r border-border flex flex-col min-h-screen bg-white'>
        {/* Logo */}
        <div className='px-6 py-5 border-b border-border'>
          <span className='text-xl font-bold tracking-tight bg-gradient-to-r from-primary via-[#fb923c] to-foreground bg-clip-text text-transparent'>
            Dreams
          </span>
          <span className='ml-2 text-[11px] font-semibold uppercase tracking-widest text-primary/70 bg-primary/10 border border-primary/20 px-1.5 py-0.5 rounded'>
            Admin
          </span>
        </div>

        {/* Nav */}
        <nav className='flex-1 py-4 px-3 space-y-1'>
          {NAV_ITEMS.map(({ label, icon: Icon, id }) => (
            <button
              key={id}
              onClick={() => setActiveNav(id)}
              className={[
                "w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-200 cursor-pointer",
                activeNav === id
                  ? "bg-primary/15 text-primary border border-primary/20"
                  : "text-muted-foreground hover:text-foreground hover:bg-black/5",
              ].join(" ")}
            >
              <Icon size={18} />
              {label}
            </button>
          ))}
        </nav>

        {/* User pill */}
        <div className='px-4 py-4 border-t border-border'>
          <div className='flex items-center gap-3 mb-3'>
            <div className='w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center text-primary text-xs font-bold'>
              {user.email?.[0]?.toUpperCase() ?? "A"}
            </div>
            <div className='flex-1 overflow-hidden'>
              <p className='text-xs font-semibold text-foreground truncate'>
                {user.email}
              </p>
              <p className='text-[11px] text-muted-foreground'>Super Admin</p>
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
        </div>
      </aside>

      {/* ── Main ────────────────────────────────────────────────── */}
      <div className='flex-1 flex flex-col overflow-hidden'>
        {/* Top bar */}
        <header className='border-b border-border px-8 py-4 flex items-center justify-between bg-white/60 backdrop-blur-sm sticky top-0 z-10'>
          <div>
            <h1 className='text-lg font-semibold text-foreground'>
              {NAV_ITEMS.find((n) => n.id === activeNav)?.label ?? "Overview"}
            </h1>
            <p className='text-xs text-muted-foreground'>Super Admin Panel</p>
          </div>
          <div className='flex items-center gap-3'>
            <span className='text-xs text-muted-foreground'>
              {new Date().toLocaleDateString("en-US", {
                weekday: "short",
                year: "numeric",
                month: "short",
                day: "numeric",
              })}
            </span>
          </div>
        </header>

        <main className='flex-1 overflow-y-auto px-8 py-8'>
          {/* ── Stats cards ─────────────────────────────────────── */}
          <div className='grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8'>
            {STATS.map((s) => (
              <div
                key={s.label}
                className='bg-white border border-border rounded-xl p-5 flex flex-col gap-1'
              >
                <span className='text-xs text-muted-foreground uppercase tracking-widest'>
                  {s.label}
                </span>
                <span className='text-3xl font-bold text-foreground tracking-tight'>
                  {s.value}
                </span>
                <span
                  className={[
                    "text-xs font-medium",
                    s.up ? "text-green-400" : "text-red-400",
                  ].join(" ")}
                >
                  {s.change} vs last month
                </span>
              </div>
            ))}
          </div>

          {/* ── Two column grid ─────────────────────────────────── */}
          <div className='grid grid-cols-1 lg:grid-cols-2 gap-6'>
            {/* Recent Users */}
            <section className='bg-white border border-border rounded-xl overflow-hidden'>
              <div className='px-6 py-4 border-b border-border flex items-center justify-between'>
                <h2 className='text-sm font-semibold text-foreground'>
                  Recent Users
                </h2>
                <button className='text-xs text-primary hover:underline'>
                  View all
                </button>
              </div>
              <ul>
                {RECENT_USERS.map((u, i) => (
                  <li
                    key={u.email}
                    className={[
                      "flex items-center gap-4 px-6 py-3",
                      i !== RECENT_USERS.length - 1
                        ? "border-b border-border"
                        : "",
                    ].join(" ")}
                  >
                    <div className='w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center text-xs font-bold shrink-0'>
                      {u.name[0]}
                    </div>
                    <div className='flex-1 min-w-0'>
                      <p className='text-sm font-medium text-foreground truncate'>
                        {u.name}
                      </p>
                      <p className='text-xs text-muted-foreground truncate'>
                        {u.email}
                      </p>
                    </div>
                    <span
                      className={[
                        "text-[11px] font-medium px-2 py-0.5 rounded-full border",
                        roleBadge(u.role),
                      ].join(" ")}
                    >
                      {u.role.replace("_", " ")}
                    </span>
                    <span
                      className={[
                        "w-2 h-2 rounded-full shrink-0",
                        statusDot(u.status),
                      ].join(" ")}
                    />
                  </li>
                ))}
              </ul>
            </section>

            {/* Recent Events */}
            <section className='bg-white border border-border rounded-xl overflow-hidden'>
              <div className='px-6 py-4 border-b border-border flex items-center justify-between'>
                <h2 className='text-sm font-semibold text-foreground'>
                  Recent Events
                </h2>
                <button className='text-xs text-primary hover:underline'>
                  View all
                </button>
              </div>
              <ul>
                {RECENT_EVENTS.map((e, i) => (
                  <li
                    key={e.name}
                    className={[
                      "flex items-center gap-4 px-6 py-3",
                      i !== RECENT_EVENTS.length - 1
                        ? "border-b border-border"
                        : "",
                    ].join(" ")}
                  >
                    <div className='flex-1 min-w-0'>
                      <p className='text-sm font-medium text-foreground truncate'>
                        {e.name}
                      </p>
                      <p className='text-xs text-muted-foreground'>
                        {e.tenant}
                      </p>
                    </div>
                    <span className='text-xs text-muted-foreground'>
                      {e.attendees} attendees
                    </span>
                    <span
                      className={[
                        "flex items-center gap-1.5 text-[11px] font-medium capitalize",
                        e.status === "active"
                          ? "text-green-400"
                          : e.status === "draft"
                            ? "text-yellow-400"
                            : "text-zinc-500",
                      ].join(" ")}
                    >
                      <span
                        className={[
                          "w-1.5 h-1.5 rounded-full",
                          statusDot(e.status),
                        ].join(" ")}
                      />
                      {e.status}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          {/* ── Bottom row: chart + activity ────────────────────── */}
          <div className='mt-6 grid grid-cols-1 lg:grid-cols-2 gap-6'>
            {/* Platform Activity chart */}
            <section className='bg-white border border-border rounded-xl p-6'>
              <div className='flex items-center justify-between mb-6'>
                <h2 className='text-sm font-semibold text-foreground'>
                  Platform Activity
                </h2>
                <span className='text-xs text-muted-foreground'>
                  Last 30 days
                </span>
              </div>
              <div className='flex items-end gap-1.5 h-32'>
                {[
                  40, 65, 45, 80, 55, 70, 90, 60, 75, 50, 85, 95, 70, 60, 80, 55,
                  65, 90, 75, 85, 70, 60, 55, 80, 95, 75, 85, 65, 90, 100,
                ].map((h, i) => (
                  <div
                    key={i}
                    className='flex-1 rounded-t bg-primary/30 hover:bg-primary/60 transition-colors duration-150 cursor-pointer'
                    style={{ height: `${h}%` }}
                  />
                ))}
              </div>
              <div className='flex justify-between mt-2'>
                <span className='text-[11px] text-muted-foreground'>Mar 1</span>
                <span className='text-[11px] text-muted-foreground'>Mar 30</span>
              </div>
            </section>

            {/* Recent Activity */}
            <section className='bg-white border border-border rounded-xl overflow-hidden'>
              <div className='px-6 py-4 border-b border-border flex items-center justify-between'>
                <h2 className='text-sm font-semibold text-foreground'>
                  Recent Activity
                </h2>
                <span className='text-xs text-muted-foreground'>Organizers</span>
              </div>
              <ul>
                {RECENT_ACTIVITY.map((item, i) => (
                  <li
                    key={i}
                    className={[
                      "flex items-center gap-3 px-6 py-3",
                      i !== RECENT_ACTIVITY.length - 1 ? "border-b border-border/60" : "",
                    ].join(" ")}
                  >
                    <div className='w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center shrink-0'>
                      {item.type === "invite" ? (
                        <Mail size={13} className='text-primary' />
                      ) : (
                        <Calendar size={13} className='text-primary' />
                      )}
                    </div>
                    <p className='flex-1 text-xs text-foreground leading-snug min-w-0'>
                      <span className='font-semibold'>{item.actor}</span>
                      <span className='text-muted-foreground'> {item.action} </span>
                      <span className='text-primary font-medium'>{item.target}</span>
                    </p>
                    <span className='text-[11px] text-muted-foreground shrink-0'>
                      {item.time}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </main>
      </div>
    </div>
  );
}
