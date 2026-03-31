"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { useParams, notFound } from "next/navigation";
import { Search, Zap, ArrowRight } from "lucide-react";

import { Badge } from "@/components/atoms/badge";
import { Button } from "@/components/atoms/button";
import { CreateMatchModal } from "@/components/organisms/create-match-modal/create-match-modal";
import { MatchDetailPanel } from "@/components/organisms/match-detail-panel/match-detail-panel";
import { useEvent } from "@/lib/hooks/use-events";
import { useAttendees } from "@/lib/hooks/use-attendees";
import { useAdminAttendees, useAdminMatches } from "@/lib/hooks/use-admin";

export default function AdminPage(): React.ReactElement {
  const { id } = useParams<{ id: string }>();
  const { data: event, isLoading: eventLoading, isError } = useEvent(id);
  const { data: attendees = [] } = useAttendees(id);
  const { data: adminAttendees = [], isLoading: attendeesLoading } =
    useAdminAttendees(id);
  const { data: existingMatches = [] } = useAdminMatches(id);
  const [search, setSearch] = useState("");
  const [matchOpen, setMatchOpen] = useState(false);
  const [selectedMatchId, setSelectedMatchId] = useState<string | null>(null);

  const selectedMatch =
    existingMatches.find((m) => m.id === selectedMatchId) ?? null;

  const filtered = useMemo(() => {
    if (!search.trim()) return adminAttendees;
    const q = search.toLowerCase();
    return adminAttendees.filter((entry) =>
      entry.attendee.name.toLowerCase().includes(q),
    );
  }, [adminAttendees, search]);

  if (eventLoading || attendeesLoading) {
    return (
      <div className='max-w-5xl mx-auto animate-pulse'>
        <div className='h-8 w-32 bg-black/5 rounded mb-6' />
        <div className='h-12 w-2/3 bg-black/5 rounded mb-4' />
        <div className='grid grid-cols-1 md:grid-cols-2 gap-4'>
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className='h-40 bg-black/5 rounded-xl' />
          ))}
        </div>
      </div>
    );
  }

  if (isError || !event) {
    notFound();
  }

  return (
    <div className='max-w-5xl mx-auto'>
      {/* Back */}
      <div className='mb-6'>
        <Link
          href={`/dashboard/events/${id}`}
          className='text-sm text-muted-foreground hover:text-foreground transition-colors flex items-center gap-2'
        >
          ← Back to Event
        </Link>
      </div>

      {/* Header */}
      <div className='flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8 pb-6 border-b border-border'>
        <div>
          <h1 className='text-2xl font-bold tracking-tight bg-gradient-to-r from-primary via-[#fb923c] to-foreground bg-clip-text text-transparent'>
            Match Panel
          </h1>
          <p className='text-sm text-muted-foreground mt-1'>{event.name}</p>
        </div>
        <Button
          variant='primary'
          onClick={() => setMatchOpen(true)}
          className='flex items-center gap-2'
          disabled={attendees.length < 2}
        >
          <Zap size={16} />
          Create Match
        </Button>
      </div>

      {/* Matches Section */}
      <section className='mb-10'>
        <h2 className='text-sm font-semibold uppercase tracking-widest text-muted-foreground mb-3'>
          Manual Matches
          {existingMatches.length > 0 && (
            <span className='ml-2 normal-case font-normal text-muted-foreground/60'>
              ({existingMatches.length})
            </span>
          )}
        </h2>

        {existingMatches.length === 0 ? (
          <div className='bg-white border border-border rounded-xl px-6 py-8 text-center text-muted-foreground'>
            <p className='text-sm italic'>
              No matches created yet. Use "Create Match" to pair attendees.
            </p>
          </div>
        ) : (
          <div className='bg-white border border-border rounded-xl divide-y divide-border/60'>
            {existingMatches.map((match) => {
              const giver = attendees.find((a) => a.id === match?.attendeeAId);
              const receiver = attendees.find(
                (a) => a.id === match?.attendeeBId,
              );
              const isSelected = selectedMatchId === match.id;
              return (
                <div
                  key={match.id}
                  onClick={() => setSelectedMatchId(match.id)}
                  className={[
                    "flex items-center justify-between px-5 py-3 gap-4 cursor-pointer transition-colors",
                    isSelected ? "bg-primary/5" : "hover:bg-black/[0.02]",
                  ].join(" ")}
                >
                  <div className='flex items-center gap-2 text-sm min-w-0'>
                    <span className='font-medium text-foreground truncate'>
                      {giver?.name ?? match?.attendeeAId}
                    </span>
                    <ArrowRight
                      size={14}
                      className='text-muted-foreground shrink-0'
                    />
                    <span className='font-medium text-foreground truncate'>
                      {receiver?.name ?? match?.attendeeBId}
                    </span>
                  </div>
                  <div className='flex items-center gap-2 shrink-0'>
                    <Badge
                      variant={
                        match.status === "accepted"
                          ? "success"
                          : match.status === "declined"
                            ? "danger"
                            : match.status === "notified"
                              ? "info"
                              : "warning"
                      }
                    >
                      {match.status}
                    </Badge>
                    <span className='text-xs text-muted-foreground'>→</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Search */}
      <div className='relative mb-6'>
        <Search
          size={16}
          className='absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground'
        />
        <input
          type='text'
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder='Search attendees by name…'
          className='w-full pl-9 pr-4 py-2.5 text-sm border border-border rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/50 transition-colors'
        />
      </div>

      {/* Attendee Cards */}
      {adminAttendees.length === 0 ? (
        <div className='text-center py-16 text-muted-foreground'>
          <p className='text-sm italic'>
            No attendees yet. Invite attendees to get started.
          </p>
        </div>
      ) : filtered.length === 0 ? (
        <div className='text-center py-16 text-muted-foreground'>
          <p className='text-sm italic'>No attendees match your search.</p>
        </div>
      ) : (
        <div className='grid grid-cols-1 md:grid-cols-2 gap-4'>
          {filtered.map(({ attendee, dreams, gives }) => (
            <div
              key={attendee.id}
              className='bg-white border border-border rounded-xl p-5 space-y-3'
            >
              {/* Attendee header */}
              <div className='flex items-start justify-between gap-2'>
                <div>
                  <p className='font-semibold text-foreground'>
                    {attendee.name}
                  </p>
                  <p className='text-xs text-muted-foreground'>
                    {attendee.email}
                  </p>
                </div>
                {attendee.onboardingCompleted ? (
                  <Badge variant='success'>Joined</Badge>
                ) : (
                  <Badge variant='warning'>Invited</Badge>
                )}
              </div>

              {/* Dreams */}
              <div>
                <p className='text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5'>
                  Dreams
                </p>
                {dreams.length === 0 ? (
                  <p className='text-xs text-muted-foreground/60 italic'>
                    None yet
                  </p>
                ) : (
                  <div className='flex flex-wrap gap-1.5'>
                    {dreams.map((d) => (
                      <span
                        key={d.id}
                        className='inline-block text-xs px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-100'
                        title={d.description}
                      >
                        {d.description.length > 40
                          ? d.description.slice(0, 40) + "…"
                          : d.description}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Gives */}
              <div>
                <p className='text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5'>
                  Gives
                </p>
                {gives.length === 0 ? (
                  <p className='text-xs text-muted-foreground/60 italic'>
                    None yet
                  </p>
                ) : (
                  <div className='flex flex-wrap gap-1.5'>
                    {gives.map((g) => (
                      <span
                        key={g.id}
                        className='inline-block text-xs px-2 py-0.5 rounded-full bg-green-50 text-green-700 border border-green-100'
                        title={g.description}
                      >
                        {g.description.length > 40
                          ? g.description.slice(0, 40) + "…"
                          : g.description}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <CreateMatchModal
        eventId={id}
        attendees={attendees}
        existingMatches={existingMatches}
        isOpen={matchOpen}
        onClose={() => setMatchOpen(false)}
      />

      <MatchDetailPanel
        match={selectedMatch}
        attendees={attendees}
        eventId={id}
        onClose={() => setSelectedMatchId(null)}
        onDeleted={() => setSelectedMatchId(null)}
      />
    </div>
  );
}
