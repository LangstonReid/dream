"use client";

import {
  AlertCircle,
  CheckCircle,
  Copy,
  Eye,
  Gift,
  Handshake,
  Mail,
  Sparkles,
  Star,
} from "lucide-react";

import { StatCard } from "@/components/molecules/stat-card/stat-card";
import { useEventStats } from "@/lib/hooks/use-events";

interface EventStatsGridProps {
  eventId: string;
}

export function EventStatsGrid({
  eventId,
}: EventStatsGridProps): React.ReactElement {
  const { data: stats, isLoading, isError } = useEventStats(eventId);

  if (isError) {
    return (
      <div className="flex items-center gap-2 rounded-xl border border-warning-bd bg-warning-bg px-4 py-3 text-sm text-warning-fg">
        <AlertCircle size={15} className="shrink-0" />
        Analytics could not be loaded. Please refresh the page or try again
        later.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Event recap — the "how is my event going" summary, always refreshed. */}
      <section>
        <div className="flex items-center justify-between mb-3">
          <div>
            <h2 className="text-sm font-semibold uppercase tracking-widest text-muted-foreground">
              Event Recap
            </h2>
            <p className="text-xs text-muted-foreground/70 mt-0.5">
              The success story for your event — updating in real time.
            </p>
          </div>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <StatCard
            label="Dreams Submitted"
            icon={Star}
            value={stats?.dreamsSubmitted ?? null}
            loading={isLoading}
          />
          <StatCard
            label="Gives Offered"
            icon={Gift}
            value={stats?.givesOffered ?? null}
            loading={isLoading}
          />
          <StatCard
            label="Connections Made"
            icon={Handshake}
            value={stats?.connectionsMade ?? null}
            loading={isLoading}
          />
          <StatCard
            label="Contacts Unlocked"
            icon={Copy}
            value={stats?.contactsUnlocked ?? null}
            loading={isLoading}
          />
        </div>
      </section>

      {/* Operational metrics — organizer's pipeline view. */}
      <section>
        <h3 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground/70 mb-3">
          Operations
        </h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <StatCard
            label="Invites Sent"
            icon={Mail}
            value={stats?.invitesSent ?? null}
            loading={isLoading}
          />
          <StatCard
            label="Matches Created"
            icon={Sparkles}
            value={stats?.matchesCreated ?? null}
            loading={isLoading}
          />
          <StatCard
            label="Contact Reveals"
            icon={Eye}
            value={stats?.contactReveals ?? null}
            loading={isLoading}
          />
          <StatCard
            label="Acceptances"
            icon={CheckCircle}
            value={stats?.acceptances ?? null}
            loading={isLoading}
          />
        </div>
      </section>
    </div>
  );
}
