"use client";

import { AlertCircle, CheckCircle, Eye, Mail, Sparkles } from "lucide-react";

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
      <div className='flex items-center gap-2 px-4 py-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-sm'>
        <AlertCircle size={15} className='shrink-0' />
        Analytics could not be loaded. Please refresh the page or try again later.
      </div>
    );
  }

  return (
    <div className='grid grid-cols-2 md:grid-cols-4 gap-4'>
      <StatCard
        label='Invites Sent'
        icon={Mail}
        value={stats?.invitesSent ?? null}
        loading={isLoading}
      />
      <StatCard
        label='Matches Created'
        icon={Sparkles}
        value={stats?.matchesCreated ?? null}
        loading={isLoading}
      />
      <StatCard
        label='Contact Reveals'
        icon={Eye}
        value={stats?.contactReveals ?? null}
        loading={isLoading}
      />
      <StatCard
        label='Acceptances'
        icon={CheckCircle}
        value={stats?.acceptances ?? null}
        loading={isLoading}
      />
    </div>
  );
}
