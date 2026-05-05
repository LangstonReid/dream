"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { formatDistanceToNow } from "date-fns";
import {
  Users,
  Calendar,
  ArrowLeftRight,
  Mail,
  UserPlus,
  Zap,
  CheckCircle,
  XCircle,
  LogIn,
  Eye,
  AlertCircle,
} from "lucide-react";

import { useAuth } from "@/lib/hooks/use-auth";
import { useAdminStats, useAdminActivity } from "@/lib/hooks/use-admin";

// ─── Helpers ─────────────────────────────────────────────────────────────────

// Mapping from canonical ACTIVITY_ACTIONS values to short readable phrases.
// Used as `<actor> <ACTION_LABEL[action]> <eventName>`.
const ACTION_LABEL: Record<string, string> = {
  "event.created": "created event",
  "event.updated": "updated event",
  "event.activated": "activated event",
  "event.archived": "archived event",
  "event.deleted": "deleted event",
  "attendee.invited": "invited an attendee to",
  "attendees.bulk_invited": "bulk-invited attendees to",
  "attendee.invite_resent": "resent an invite for",
  "attendee.deleted": "removed an attendee from",
  "attendee.onboarding_completed": "joined",
  "attendee.profile_updated": "updated their profile in",
  "match.created": "created a match in",
  "match.ai_accepted": "accepted a suggestion in",
  "match.notified": "sent a match notification in",
  "match.accepted": "accepted a match in",
  "match.declined": "declined a match in",
  "match.deleted": "removed a match in",
  "contact.revealed": "revealed contact info in",
  "suggestion.rejected": "rejected a suggestion in",
};

function actionLabel(action: string): string {
  return ACTION_LABEL[action] ?? action.replace(/[._]/g, " ");
}

function actionIcon(action: string): React.ReactElement {
  if (
    action.startsWith("attendee.invited") ||
    action.startsWith("attendees.") ||
    action === "attendee.invite_resent"
  )
    return <Mail size={13} className="text-primary" />;
  if (action.startsWith("event."))
    return <Calendar size={13} className="text-primary" />;
  if (action === "match.accepted")
    return <CheckCircle size={13} className="text-green-500" />;
  if (action === "match.declined" || action === "suggestion.rejected")
    return <XCircle size={13} className="text-red-400" />;
  if (action === "attendee.onboarding_completed")
    return <LogIn size={13} className="text-blue-400" />;
  if (action === "contact.revealed")
    return <Eye size={13} className="text-yellow-500" />;
  if (action.startsWith("match."))
    return <Zap size={13} className="text-yellow-500" />;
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
  return status === "active"
    ? "bg-green-500"
    : status === "draft"
      ? "bg-yellow-500"
      : "bg-zinc-400";
}

// ─── Skeletons ────────────────────────────────────────────────────────────────

function StatSkeleton(): React.ReactElement {
  return (
    <div className="bg-white border border-border rounded-xl p-5 flex flex-col gap-2 animate-pulse">
      <div className="h-3 w-20 bg-black/[0.06] rounded" />
      <div className="h-8 w-16 bg-black/[0.06] rounded" />
    </div>
  );
}

// ─── Page ────────────────────────────────────────────────────────────────────

export default function AdminPage(): React.ReactElement {
  const { user, profile } = useAuth();
  const router = useRouter();

  const isSuperAdmin = profile?.userRole === "super_admin";

  // Both hooks poll every 10s and surface real errors. They are gated on the
  // super_admin check so a non-super-admin profile never fires the requests.
  const {
    data: stats,
    isLoading: statsLoading,
    isError: statsIsError,
  } = useAdminStats(!!isSuperAdmin);
  const {
    data: activity = [],
    isLoading: activityLoading,
    isError: activityIsError,
  } = useAdminActivity(!!isSuperAdmin);

  const statsError = statsIsError ? "Could not load stats." : null;

  // Auth guard
  useEffect(() => {
    if (!user) router.replace("/login");
    if (profile && profile.userRole !== "super_admin")
      router.replace("/dashboard");
  }, [user, profile, router]);

  const STAT_CARDS = [
    { label: "Total Users", value: stats?.totalUsers, icon: Users },
    { label: "Active Events", value: stats?.activeEvents, icon: Calendar },
    {
      label: "Total Matches",
      value: stats?.totalMatches,
      icon: ArrowLeftRight,
    },
    { label: "Total Attendees", value: stats?.totalAttendees, icon: Users },
  ];

  return (
    <div className="max-w-6xl mx-auto space-y-8">
      {/* Page header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Overview
        </h1>
        <p className="text-sm text-muted-foreground mt-0.5">
          Platform at a glance
        </p>
      </div>

      {/* Error banner */}
      {statsError && (
        <div className="px-4 py-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm">
          {statsError}
        </div>
      )}

      {/* Stat cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {statsLoading
          ? [0, 1, 2, 3].map((i) => <StatSkeleton key={i} />)
          : STAT_CARDS.map((s) => {
              const Icon = s.icon;
              return (
                <div
                  key={s.label}
                  className="bg-white border border-border rounded-xl p-5 flex flex-col gap-1"
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs text-muted-foreground uppercase tracking-widest">
                      {s.label}
                    </span>
                    <Icon size={14} className="text-muted-foreground/40" />
                  </div>
                  <span className="text-3xl font-bold text-foreground tracking-tight">
                    {s.value?.toLocaleString() ?? "—"}
                  </span>
                </div>
              );
            })}
      </div>

      {/* Two columns: recent users + recent events */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Users */}
        <section className="bg-white border border-border rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-border">
            <h2 className="text-sm font-semibold text-foreground">
              Recent Users
            </h2>
          </div>
          {statsLoading ? (
            <div className="p-6 space-y-3 animate-pulse">
              {[0, 1, 2, 3, 4].map((i) => (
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
                  className={[
                    "flex items-center gap-4 px-6 py-3",
                    i !== stats!.recentUsers.length - 1
                      ? "border-b border-border"
                      : "",
                  ].join(" ")}
                >
                  <div className="w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center text-xs font-bold shrink-0">
                    {(u.name ?? u.email)[0].toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-foreground truncate">
                      {u.name ?? "—"}
                    </p>
                    <p className="text-xs text-muted-foreground truncate">
                      {u.email}
                    </p>
                  </div>
                  <span
                    className={[
                      "text-[11px] font-medium px-2 py-0.5 rounded-full border",
                      roleBadge(u.userRole),
                    ].join(" ")}
                  >
                    {u.userRole.replace(/_/g, " ")}
                  </span>
                </li>
              ))}
              {(stats?.recentUsers ?? []).length === 0 && (
                <li className="px-6 py-8 text-center text-sm text-muted-foreground">
                  No users yet.
                </li>
              )}
            </ul>
          )}
        </section>

        {/* Recent Events */}
        <section className="bg-white border border-border rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-border">
            <h2 className="text-sm font-semibold text-foreground">
              Recent Events
            </h2>
          </div>
          {statsLoading ? (
            <div className="p-6 space-y-3 animate-pulse">
              {[0, 1, 2, 3, 4].map((i) => (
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
                  className={[
                    "flex items-center gap-4 px-6 py-3",
                    i !== stats!.recentEvents.length - 1
                      ? "border-b border-border"
                      : "",
                  ].join(" ")}
                >
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-foreground truncate">
                      {e.name}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {e.attendeeCount} attendees
                    </p>
                  </div>
                  <span
                    className={[
                      "flex items-center gap-1.5 text-[11px] font-medium capitalize",
                      e.status === "active"
                        ? "text-green-500"
                        : e.status === "draft"
                          ? "text-yellow-500"
                          : "text-zinc-400",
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
              {(stats?.recentEvents ?? []).length === 0 && (
                <li className="px-6 py-8 text-center text-sm text-muted-foreground">
                  No events yet.
                </li>
              )}
            </ul>
          )}
        </section>
      </div>

      {/* Activity feed */}
      <section className="bg-white border border-border rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-border flex items-center justify-between">
          <h2 className="text-sm font-semibold text-foreground">
            Recent Activity
          </h2>
          <span className="text-xs text-muted-foreground">All users</span>
        </div>

        <div className="max-h-[400px] overflow-y-auto">
          {activityLoading ? (
            <div className="p-6 space-y-3 animate-pulse">
              {[0, 1, 2, 3, 4].map((i) => (
                <div key={i} className="flex items-center gap-3">
                  <div className="w-7 h-7 rounded-full bg-black/[0.06] shrink-0" />
                  <div className="flex-1 space-y-1.5">
                    <div className="h-3 bg-black/[0.06] rounded w-full" />
                    <div className="h-2.5 bg-black/[0.06] rounded w-1/3" />
                  </div>
                </div>
              ))}
            </div>
          ) : activityIsError ? (
            <div className="m-6 flex items-center gap-2 px-4 py-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-sm">
              <AlertCircle size={15} className="shrink-0" />
              Activity feed could not be loaded. Please refresh the page.
            </div>
          ) : activity.length === 0 ? (
            <p className="px-6 py-8 text-center text-sm text-muted-foreground">
              No activity yet.
            </p>
          ) : (
            <ul className="divide-y divide-border/60">
              {activity.map((item) => (
                <li key={item.id} className="flex items-start gap-3 px-6 py-3">
                  <div className="w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center shrink-0 mt-0.5">
                    {actionIcon(item.action)}
                  </div>
                  <p className="flex-1 text-xs text-foreground leading-snug min-w-0">
                    <span className="font-semibold">
                      {item.actorName ?? item.actorEmail ?? "Unknown"}
                    </span>
                    <span className="text-muted-foreground">
                      {" "}
                      {actionLabel(item.action)}{" "}
                    </span>
                    {item.eventName && (
                      <span className="text-primary font-medium">
                        {item.eventName}
                      </span>
                    )}
                  </p>
                  <span className="text-[11px] text-muted-foreground shrink-0 mt-0.5">
                    {formatDistanceToNow(new Date(item.createdAt), {
                      addSuffix: true,
                    })}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
