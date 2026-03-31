"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { useParams, notFound } from "next/navigation";
import { Search, Zap } from "lucide-react";

import { Badge } from "@/components/atoms/badge";
import { Button } from "@/components/atoms/button";
import { CreateMatchModal } from "@/components/organisms/create-match-modal/create-match-modal";
import { useEvent } from "@/lib/hooks/use-events";
import { useAdminAttendees, useAdminMatches } from "@/lib/hooks/use-admin";

export default function AdminPage(): React.ReactElement {
  const { id } = useParams<{ id: string }>();
  const { data: event, isLoading: eventLoading, isError } = useEvent(id);
  const { data: adminAttendees = [], isLoading: attendeesLoading } = useAdminAttendees(id);
  const { data: existingMatches = [] } = useAdminMatches(id);
  const [search, setSearch] = useState("");
  const [matchOpen, setMatchOpen] = useState(false);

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

  const hasGivesOrDreams = adminAttendees.some(
    (e) => e.gives.length > 0 || e.dreams.length > 0,
  );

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
          disabled={adminAttendees.length < 2 || !hasGivesOrDreams}
        >
          <Zap size={16} />
          Create Match
        </Button>
      </div>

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
          {filtered.map(({ attendee, dreams, gives }) => {
            const matchCount = existingMatches.filter(
              (m) => m.attendeeAId === attendee.id || m.attendeeBId === attendee.id,
            ).length;

            return (
              <Link
                key={attendee.id}
                href={`/dashboard/events/${id}/matches/${attendee.id}`}
                className='block bg-white border border-border rounded-xl p-5 space-y-3 hover:border-primary/40 hover:shadow-sm transition-all cursor-pointer'
              >
                {/* Attendee header */}
                <div className='flex items-start justify-between gap-2'>
                  <div>
                    <p className='font-semibold text-foreground'>{attendee.name}</p>
                    <p className='text-xs text-muted-foreground'>{attendee.email}</p>
                  </div>
                  <div className='flex items-center gap-2 shrink-0'>
                    {matchCount > 0 && (
                      <span className='text-xs px-2 py-0.5 rounded-full bg-primary/10 text-primary font-medium'>
                        {matchCount} match{matchCount !== 1 ? "es" : ""}
                      </span>
                    )}
                    {attendee.onboardingCompleted ? (
                      <Badge variant='success'>Joined</Badge>
                    ) : (
                      <Badge variant='warning'>Invited</Badge>
                    )}
                  </div>
                </div>

                {/* Dreams */}
                <div>
                  <p className='text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5'>
                    Dreams
                  </p>
                  {dreams.length === 0 ? (
                    <p className='text-xs text-muted-foreground/60 italic'>None yet</p>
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
                    <p className='text-xs text-muted-foreground/60 italic'>None yet</p>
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
              </Link>
            );
          })}
        </div>
      )}

      <CreateMatchModal
        eventId={id}
        adminAttendees={adminAttendees}
        existingMatches={existingMatches}
        isOpen={matchOpen}
        onClose={() => setMatchOpen(false)}
      />
    </div>
  );
}
