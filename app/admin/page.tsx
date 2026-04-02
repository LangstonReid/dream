"use client";

import { useRouter } from "next/navigation";
import { useState, useEffect } from "react";
import { formatDistanceToNow } from "date-fns";
import {
  LayoutGrid, Users, Calendar, Building2, Settings,
  Mail, UserPlus, Zap, CheckCircle, XCircle, LogIn,
} from "lucide-react";

import { Button } from "@/components/atoms/button/button";
import { useAuth } from "@/lib/hooks/use-auth";
import type { AdminActivityItem } from "@/app/api/admin/activity/route";

// ─── Types ───────────────────────────────────────────────────────────────────

interface AdminStats {
  totalUsers: number;
  activeEvents: number;
  totalMatches: number;
  totalAttendees: number;
  recentUsers: { id: string; name: string | null; email: string; userRole: string; createdAt: string }[];
  recentEvents: { id: string; name: string; status: string; attendeeCount: number; createdAt: string }[];
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

const ACTION_LABEL: Record<string, string> = {
  invited_attendees: 'invited attendees to',
  created_event: 'created event',
  match_accepted: 'accepted a match in',
  match_declined: 'declined a match in',
  onboarding_completed: 'joined event',
  match_created: 'created a match in',
  attendee_deleted: 'removed an attendee from',
};

function actionLabel(action: string): string {
  return ACTION_LABEL[action] ?? action.replace(/_/g, ' ');
}

function actionIcon(action: string): React.ReactElement {
  if (action.includes('invite')) return <Mail size={13} className="text-primary" />;
  if (action.includes('event')) return <Calendar size={13} className="text-primary" />;
  if (action === 'match_accepted') return <CheckCircle size={13} className="text-green-500" />;
  if (action === 'match_declined') return <XCircle size={13} className="text-red-400" />;
  if (action === 'onboarding_completed') return <LogIn size={13} className="text-blue-400" />;
  if (action.includes('match')) return <Zap size={13} className="text-yellow-500" />;
  return <UserPlus size={13} className="text-primary" />;
}

function roleBadge(role: string): string {
  const map: Record<string, string> = {
    super_admin: "bg-purple-500/20 text-purple-400 border-purple-500/30",
    organizer: "bg-primary/20 text-primary border-primary/30",
    event_admin: "bg-blue-500/20 text-blue-400 border-blue-500/30",
    user: "bg-muted/40 text-muted-foreground border-border",
  };
  return map[role] ?? "bg-muted/40 text-muted-foreground border-border";
}

function statusDot(status: string): string {
  return status === "active" ? "bg-green-500" : status === "draft" ? "bg-yellow-500" : "bg-zinc-400";
}

const NAV_ITEMS = [
  { label: "Overview", icon: LayoutGrid, id: "overview" },
  { label: "Users", icon: Users, id: "users" },
  { label: "Events", icon: Calendar, id: "events" },
  { label: "Tenants", icon: Building2, id: "tenants" },
  { label: "Settings", icon: Settings, id: "settings" },
];

// ─── Skeleton ────────────────────────────────────────────────────────────────

function StatSkeleton(): React.ReactElement {
  return (
    <div className="bg-white border border-border rounded-xl p-5 flex flex-col gap-2 animate-pulse">
      <div className="h-3 w-20 bg-black/[0.06] rounded" />
      <div className="h-8 w-16 bg-black/[0.06] rounded" />
      <div className="h-3 w-24 bg-black/[0.06] rounded" />
    </div>
  );
}

// ─── Page ────────────────────────────────────────────────────────────────────

export default function AdminPage(): React.ReactElement {
  const { user, profile, loading, signOut } = useAuth();
  const router = useRouter();
  const [activeNav, setActiveNav] = useState("overview");

  const [stats, setStats] = useState<AdminStats | null>(null);
  const [statsLoading, setStatsLoading] = useState(true);
  const [statsError, setStatsError] = useState<string | null>(null);

  const [activity, setActivity] = useState<AdminActivityItem[]>([]);
  const [activityLoading, setActivityLoading] = useState(true);

  // ── Auth guard ─────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!loading && !user) router.replace('/login');
    if (!loading && profile && profile.userRole !== 'super_admin') router.replace('/dashboard');
  }, [loading, user, profile, router]);

  // ── Fetch stats ────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!profile || profile.userRole !== 'super_admin') return;
    setStatsLoading(true);
    fetch('/api/admin/stats')
      .then((r) => r.json())
      .then((json) => {
        if (json.success) setStats(json.data);
        else setStatsError('Could not load stats.');
      })
      .catch(() => setStatsError('Could not load stats.'))
      .finally(() => setStatsLoading(false));
  }, [profile]);

  // ── Fetch activity ─────────────────────────────────────────────────────────
  useEffect(() => {
    if (!profile || profile.userRole !== 'super_admin') return;
    setActivityLoading(true);
    fetch('/api/admin/activity')
      .then((r) => r.json())
      .then((json) => { if (json.success) setActivity(json.data ?? []); })
      .catch(() => {})
      .finally(() => setActivityLoading(false));
  }, [profile]);

  if (loading || !profile) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <span className="text-muted-foreground text-sm animate-pulse">Loading…</span>
      </div>
    );
  }

  const STAT_CARDS = [
    { label: "Total Users",      value: stats?.totalUsers },
    { label: "Active Events",    value: stats?.activeEvents },
    { label: "Total Matches",    value: stats?.totalMatches },
    { label: "Total Attendees",  value: stats?.totalAttendees },
  ];

  return (
    <div className="min-h-screen bg-background text-foreground flex">

      {/* ── Sidebar ────────────────────────────────────────────── */}
      <aside className="w-64 shrink-0 border-r border-border flex flex-col min-h-screen bg-white">
        {/* Logo */}
        <div className="px-6 py-5 border-b border-border">
          <span className="text-xl font-bold tracking-tight bg-gradient-to-r from-primary via-[#fb923c] to-foreground bg-clip-text text-transparent">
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
              type="button"
              onClick={() => setActiveNav(id)}
              className={[
                "w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-200",
                activeNav === id
                  ? "bg-primary/15 text-primary border border-primary/20"
                  : "text-muted-foreground hover:text-foreground hover:bg-black/5 border border-transparent",
              ].join(" ")}
            >
              <Icon size={17} />
              {label}
            </button>
          ))}
        </nav>

        {/* User pill */}
        <div className="px-4 py-4 border-t border-border">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center text-primary text-xs font-bold shrink-0">
              {user?.email?.[0]?.toUpperCase() ?? "A"}
            </div>
            <div className="flex-1 overflow-hidden">
              <p className="text-xs font-semibold text-foreground truncate">{user?.email}</p>
              <p className="text-[11px] text-muted-foreground">Super Admin</p>
            </div>
          </div>
          <Button variant="outline" size="sm" onClick={signOut} className="w-full">
            Sign Out
          </Button>
        </div>
      </aside>

      {/* ── Main ───────────────────────────────────────────────── */}
      <div className="flex-1 flex flex-col overflow-hidden">

        {/* Top bar */}
        <header className="border-b border-border px-8 py-4 flex items-center justify-between bg-white/60 backdrop-blur-sm sticky top-0 z-10">
          <div>
            <h1 className="text-lg font-semibold text-foreground">
              {NAV_ITEMS.find((n) => n.id === activeNav)?.label ?? "Overview"}
            </h1>
            <p className="text-xs text-muted-foreground">Super Admin Panel</p>
          </div>
          <span className="text-xs text-muted-foreground">
            {new Date().toLocaleDateString("en-US", { weekday: "short", year: "numeric", month: "short", day: "numeric" })}
          </span>
        </header>

        <main className="flex-1 overflow-y-auto px-8 py-8">

          {/* Error banner */}
          {statsError && (
            <div className="mb-6 px-4 py-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm">
              {statsError}
            </div>
          )}

          {/* ── Stat cards ──────────────────────────────────────── */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
            {statsLoading
              ? [0, 1, 2, 3].map((i) => <StatSkeleton key={i} />)
              : STAT_CARDS.map((s) => (
                  <div key={s.label} className="bg-white border border-border rounded-xl p-5 flex flex-col gap-1">
                    <span className="text-xs text-muted-foreground uppercase tracking-widest">{s.label}</span>
                    <span className="text-3xl font-bold text-foreground tracking-tight">
                      {s.value?.toLocaleString() ?? "—"}
                    </span>
                  </div>
                ))
            }
          </div>

          {/* ── Two column: recent users + recent events ─────────── */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

            {/* Recent Users */}
            <section className="bg-white border border-border rounded-xl overflow-hidden">
              <div className="px-6 py-4 border-b border-border">
                <h2 className="text-sm font-semibold text-foreground">Recent Users</h2>
              </div>
              {statsLoading ? (
                <div className="p-6 space-y-3 animate-pulse">
                  {[0,1,2,3,4].map((i) => (
                    <div key={i} className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-black/[0.06]" />
                      <div className="flex-1 space-y-1.5">
                        <div className="h-3 bg-black/[0.06] rounded w-2/3" />
                        <div className="h-2.5 bg-black/[0.06] rounded w-1/2" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <ul>
                  {(stats?.recentUsers ?? []).map((u, i) => (
                    <li
                      key={u.id}
                      className={["flex items-center gap-4 px-6 py-3", i !== (stats!.recentUsers.length - 1) ? "border-b border-border" : ""].join(" ")}
                    >
                      <div className="w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center text-xs font-bold shrink-0">
                        {(u.name ?? u.email)[0].toUpperCase()}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-foreground truncate">{u.name ?? "—"}</p>
                        <p className="text-xs text-muted-foreground truncate">{u.email}</p>
                      </div>
                      <span className={["text-[11px] font-medium px-2 py-0.5 rounded-full border", roleBadge(u.userRole)].join(" ")}>
                        {u.userRole.replace(/_/g, " ")}
                      </span>
                    </li>
                  ))}
                  {!statsLoading && (stats?.recentUsers ?? []).length === 0 && (
                    <li className="px-6 py-8 text-center text-sm text-muted-foreground">No users yet.</li>
                  )}
                </ul>
              )}
            </section>

            {/* Recent Events */}
            <section className="bg-white border border-border rounded-xl overflow-hidden">
              <div className="px-6 py-4 border-b border-border">
                <h2 className="text-sm font-semibold text-foreground">Recent Events</h2>
              </div>
              {statsLoading ? (
                <div className="p-6 space-y-3 animate-pulse">
                  {[0,1,2,3,4].map((i) => (
                    <div key={i} className="flex items-center gap-3">
                      <div className="flex-1 space-y-1.5">
                        <div className="h-3 bg-black/[0.06] rounded w-3/4" />
                        <div className="h-2.5 bg-black/[0.06] rounded w-1/3" />
                      </div>
                      <div className="h-3 w-12 bg-black/[0.06] rounded" />
                    </div>
                  ))}
                </div>
              ) : (
                <ul>
                  {(stats?.recentEvents ?? []).map((e, i) => (
                    <li
                      key={e.id}
                      className={["flex items-center gap-4 px-6 py-3", i !== (stats!.recentEvents.length - 1) ? "border-b border-border" : ""].join(" ")}
                    >
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-foreground truncate">{e.name}</p>
                        <p className="text-xs text-muted-foreground">{e.attendeeCount} attendees</p>
                      </div>
                      <span className={["flex items-center gap-1.5 text-[11px] font-medium capitalize", e.status === "active" ? "text-green-500" : e.status === "draft" ? "text-yellow-500" : "text-zinc-400"].join(" ")}>
                        <span className={["w-1.5 h-1.5 rounded-full", statusDot(e.status)].join(" ")} />
                        {e.status}
                      </span>
                    </li>
                  ))}
                  {!statsLoading && (stats?.recentEvents ?? []).length === 0 && (
                    <li className="px-6 py-8 text-center text-sm text-muted-foreground">No events yet.</li>
                  )}
                </ul>
              )}
            </section>
          </div>

          {/* ── Bottom row: bar chart + activity ─────────────────── */}
          <div className="mt-6 grid grid-cols-1 lg:grid-cols-2 gap-6">

            {/* Platform Activity chart (visual placeholder) */}
            <section className="bg-white border border-border rounded-xl p-6">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-sm font-semibold text-foreground">Platform Activity</h2>
                <span className="text-xs text-muted-foreground">Last 30 days</span>
              </div>
              <div className="flex items-end gap-1.5 h-32">
                {[40,65,45,80,55,70,90,60,75,50,85,95,70,60,80,55,65,90,75,85,70,60,55,80,95,75,85,65,90,100].map((h, i) => (
                  <div
                    key={i}
                    className="flex-1 rounded-t bg-primary/30 hover:bg-primary/60 transition-colors duration-150"
                    style={{ height: `${h}%` }}
                  />
                ))}
              </div>
              <div className="flex justify-between mt-2">
                <span className="text-[11px] text-muted-foreground">30 days ago</span>
                <span className="text-[11px] text-muted-foreground">Today</span>
              </div>
            </section>

            {/* Recent Activity — live data */}
            <section className="bg-white border border-border rounded-xl overflow-hidden">
              <div className="px-6 py-4 border-b border-border flex items-center justify-between">
                <h2 className="text-sm font-semibold text-foreground">Recent Activity</h2>
                <span className="text-xs text-muted-foreground">All users</span>
              </div>

              {activityLoading ? (
                <div className="p-6 space-y-3 animate-pulse">
                  {[0,1,2,3,4].map((i) => (
                    <div key={i} className="flex items-center gap-3">
                      <div className="w-7 h-7 rounded-full bg-black/[0.06] shrink-0" />
                      <div className="flex-1 space-y-1.5">
                        <div className="h-3 bg-black/[0.06] rounded w-full" />
                        <div className="h-2.5 bg-black/[0.06] rounded w-1/3" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : activity.length === 0 ? (
                <p className="px-6 py-8 text-center text-sm text-muted-foreground">No activity yet.</p>
              ) : (
                <ul className="max-h-72 overflow-y-auto">
                  {activity.map((item, i) => (
                    <li
                      key={item.id}
                      className={["flex items-start gap-3 px-6 py-3", i !== activity.length - 1 ? "border-b border-border/60" : ""].join(" ")}
                    >
                      <div className="w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center shrink-0 mt-0.5">
                        {actionIcon(item.action)}
                      </div>
                      <p className="flex-1 text-xs text-foreground leading-snug min-w-0">
                        <span className="font-semibold">{item.actorName ?? item.actorEmail ?? "Unknown"}</span>
                        <span className="text-muted-foreground"> {actionLabel(item.action)} </span>
                        {item.eventName && (
                          <span className="text-primary font-medium">{item.eventName}</span>
                        )}
                      </p>
                      <span className="text-[11px] text-muted-foreground shrink-0 mt-0.5">
                        {formatDistanceToNow(new Date(item.createdAt), { addSuffix: true })}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </main>
      </div>
    </div>
  );
}
