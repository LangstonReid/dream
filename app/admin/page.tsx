'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { Button } from '@/components/atoms/button/button';
import { useAuth } from '@/lib/hooks/use-auth';

// ─── Dummy data ─────────────────────────────────────────────────────────────

const STATS = [
  { label: 'Total Users', value: '2,548', change: '+12%', up: true },
  { label: 'Active Events', value: '34', change: '+5', up: true },
  { label: 'Total Matches', value: '891', change: '+8%', up: true },
  { label: 'Active Tenants', value: '12', change: '-1', up: false },
];

const RECENT_USERS = [
  { name: 'Alice Johnson', email: 'alice@example.com', role: 'organizer', status: 'active' },
  { name: 'Bob Smith', email: 'bob@example.com', role: 'attendee', status: 'active' },
  { name: 'Carlos Mendes', email: 'carlos@example.com', role: 'organizer', status: 'inactive' },
  { name: 'Diana Prince', email: 'diana@example.com', role: 'event_admin', status: 'active' },
  { name: 'Ethan Zhao', email: 'ethan@example.com', role: 'attendee', status: 'active' },
];

const RECENT_EVENTS = [
  { name: 'Dream Summit 2026', tenant: 'Acme Corp', status: 'active', attendees: 120 },
  { name: 'Startup Mixer', tenant: 'Launchpad Inc', status: 'draft', attendees: 45 },
  { name: 'Creative Minds', tenant: 'Acme Corp', status: 'archived', attendees: 200 },
  { name: 'Tech Catalyst', tenant: 'Velocity Ventures', status: 'active', attendees: 85 },
];

const NAV_ITEMS = [
  { label: 'Overview', icon: GridIcon, id: 'overview' },
  { label: 'Users', icon: UsersIcon, id: 'users' },
  { label: 'Events', icon: CalendarIcon, id: 'events' },
  { label: 'Tenants', icon: BuildingIcon, id: 'tenants' },
  { label: 'Settings', icon: SettingsIcon, id: 'settings' },
];

// ─── Icon components ────────────────────────────────────────────────────────

function GridIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="7" height="7" /><rect x="14" y="3" width="7" height="7" />
      <rect x="14" y="14" width="7" height="7" /><rect x="3" y="14" width="7" height="7" />
    </svg>
  );
}

function UsersIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" />
      <path d="M23 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  );
}

function CalendarIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="4" width="18" height="18" rx="2" ry="2" /><line x1="16" y1="2" x2="16" y2="6" />
      <line x1="8" y1="2" x2="8" y2="6" /><line x1="3" y1="10" x2="21" y2="10" />
    </svg>
  );
}

function BuildingIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2" y="7" width="20" height="14" rx="2" /><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
    </svg>
  );
}

function SettingsIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="3" />
      <path d="M19.07 4.93a10 10 0 0 1 0 14.14M4.93 19.07a10 10 0 0 1 0-14.14" />
      <path d="M12 2v2M12 20v2M2 12H4m16 0h2" />
    </svg>
  );
}

// ─── Helper ──────────────────────────────────────────────────────────────────

function roleBadge(role: string) {
  const map: Record<string, string> = {
    super_admin: 'bg-purple-500/20 text-purple-400 border-purple-500/30',
    organizer: 'bg-primary/20 text-primary border-primary/30',
    event_admin: 'bg-blue-500/20 text-blue-400 border-blue-500/30',
    attendee: 'bg-muted/40 text-muted-foreground border-border',
  };
  return map[role] ?? 'bg-muted/40 text-muted-foreground border-border';
}

function statusDot(status: string) {
  return status === 'active'
    ? 'bg-green-500'
    : status === 'draft'
    ? 'bg-yellow-500'
    : 'bg-zinc-500';
}

// ─── Page ────────────────────────────────────────────────────────────────────

export default function AdminPage(): React.ReactElement {
  const { user, loading, signOut } = useAuth();
  const router = useRouter();
  const [activeNav, setActiveNav] = useState('overview');

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0b0b0b] flex items-center justify-center">
        <span className="text-muted-foreground text-sm animate-pulse">Loading…</span>
      </div>
    );
  }

  if (!user) {
    router.replace('/login');
    return <></>;
  }

  return (
    <div className="min-h-screen bg-[#0b0b0b] text-foreground flex">
      {/* ── Sidebar ─────────────────────────────────────────────── */}
      <aside className="w-64 shrink-0 border-r border-border flex flex-col min-h-screen bg-[#0f0f0f]">
        {/* Logo */}
        <div className="px-6 py-5 border-b border-border">
          <span className="text-xl font-bold tracking-tight bg-gradient-to-r from-primary via-[#ff7a9e] to-white bg-clip-text text-transparent">
            Dreams
          </span>
          <span className="ml-2 text-[11px] font-semibold uppercase tracking-widest text-primary/70 bg-primary/10 border border-primary/20 px-1.5 py-0.5 rounded">
            Admin
          </span>
        </div>

        {/* Nav */}
        <nav className="flex-1 py-4 px-3 space-y-1">
          {NAV_ITEMS.map(({ label, icon: Icon, id }) => (
            <button
              key={id}
              onClick={() => setActiveNav(id)}
              className={[
                'w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-200 cursor-pointer',
                activeNav === id
                  ? 'bg-primary/15 text-primary border border-primary/20'
                  : 'text-muted-foreground hover:text-foreground hover:bg-white/5',
              ].join(' ')}
            >
              <Icon />
              {label}
            </button>
          ))}
        </nav>

        {/* User pill */}
        <div className="px-4 py-4 border-t border-border">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center text-primary text-xs font-bold">
              {user.email?.[0]?.toUpperCase() ?? 'A'}
            </div>
            <div className="flex-1 overflow-hidden">
              <p className="text-xs font-semibold text-foreground truncate">{user.email}</p>
              <p className="text-[11px] text-muted-foreground">Super Admin</p>
            </div>
          </div>
          <Button variant="outline" size="sm" onClick={signOut} className="w-full">
            Sign Out
          </Button>
        </div>
      </aside>

      {/* ── Main ────────────────────────────────────────────────── */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Top bar */}
        <header className="border-b border-border px-8 py-4 flex items-center justify-between bg-[#0f0f0f]/60 backdrop-blur-sm sticky top-0 z-10">
          <div>
            <h1 className="text-lg font-semibold text-foreground">
              {NAV_ITEMS.find((n) => n.id === activeNav)?.label ?? 'Overview'}
            </h1>
            <p className="text-xs text-muted-foreground">Super Admin Panel</p>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs text-muted-foreground">
              {new Date().toLocaleDateString('en-US', { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' })}
            </span>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto px-8 py-8">
          {/* ── Stats cards ─────────────────────────────────────── */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
            {STATS.map((s) => (
              <div key={s.label} className="bg-[#141414] border border-border rounded-xl p-5 flex flex-col gap-1">
                <span className="text-xs text-muted-foreground uppercase tracking-widest">{s.label}</span>
                <span className="text-3xl font-bold text-foreground tracking-tight">{s.value}</span>
                <span className={['text-xs font-medium', s.up ? 'text-green-400' : 'text-red-400'].join(' ')}>
                  {s.change} vs last month
                </span>
              </div>
            ))}
          </div>

          {/* ── Two column grid ─────────────────────────────────── */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Recent Users */}
            <section className="bg-[#141414] border border-border rounded-xl overflow-hidden">
              <div className="px-6 py-4 border-b border-border flex items-center justify-between">
                <h2 className="text-sm font-semibold text-foreground">Recent Users</h2>
                <button className="text-xs text-primary hover:underline">View all</button>
              </div>
              <ul>
                {RECENT_USERS.map((u, i) => (
                  <li
                    key={u.email}
                    className={['flex items-center gap-4 px-6 py-3', i !== RECENT_USERS.length - 1 ? 'border-b border-border' : ''].join(' ')}
                  >
                    <div className="w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center text-xs font-bold shrink-0">
                      {u.name[0]}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-foreground truncate">{u.name}</p>
                      <p className="text-xs text-muted-foreground truncate">{u.email}</p>
                    </div>
                    <span className={['text-[11px] font-medium px-2 py-0.5 rounded-full border', roleBadge(u.role)].join(' ')}>
                      {u.role.replace('_', ' ')}
                    </span>
                    <span className={['w-2 h-2 rounded-full shrink-0', statusDot(u.status)].join(' ')} />
                  </li>
                ))}
              </ul>
            </section>

            {/* Recent Events */}
            <section className="bg-[#141414] border border-border rounded-xl overflow-hidden">
              <div className="px-6 py-4 border-b border-border flex items-center justify-between">
                <h2 className="text-sm font-semibold text-foreground">Recent Events</h2>
                <button className="text-xs text-primary hover:underline">View all</button>
              </div>
              <ul>
                {RECENT_EVENTS.map((e, i) => (
                  <li
                    key={e.name}
                    className={['flex items-center gap-4 px-6 py-3', i !== RECENT_EVENTS.length - 1 ? 'border-b border-border' : ''].join(' ')}
                  >
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-foreground truncate">{e.name}</p>
                      <p className="text-xs text-muted-foreground">{e.tenant}</p>
                    </div>
                    <span className="text-xs text-muted-foreground">{e.attendees} attendees</span>
                    <span className={['flex items-center gap-1.5 text-[11px] font-medium capitalize', e.status === 'active' ? 'text-green-400' : e.status === 'draft' ? 'text-yellow-400' : 'text-zinc-500'].join(' ')}>
                      <span className={['w-1.5 h-1.5 rounded-full', statusDot(e.status)].join(' ')} />
                      {e.status}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          {/* ── Activity chart placeholder ─────────────────────── */}
          <section className="mt-6 bg-[#141414] border border-border rounded-xl p-6">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-sm font-semibold text-foreground">Platform Activity</h2>
              <span className="text-xs text-muted-foreground">Last 30 days</span>
            </div>
            <div className="flex items-end gap-1.5 h-32">
              {[40, 65, 45, 80, 55, 70, 90, 60, 75, 50, 85, 95, 70, 60, 80, 55, 65, 90, 75, 85, 70, 60, 55, 80, 95, 75, 85, 65, 90, 100].map(
                (h, i) => (
                  <div
                    key={i}
                    className="flex-1 rounded-t bg-primary/30 hover:bg-primary/60 transition-colors duration-150 cursor-pointer"
                    style={{ height: `${h}%` }}
                  />
                )
              )}
            </div>
            <div className="flex justify-between mt-2">
              <span className="text-[11px] text-muted-foreground">Mar 1</span>
              <span className="text-[11px] text-muted-foreground">Mar 30</span>
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}
