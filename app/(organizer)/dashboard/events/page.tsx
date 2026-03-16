"use client";

import { useState, useCallback, useEffect } from "react";
import Link from "next/link";
import { Button } from "@/components/atoms/button/button";
import { EventsTable } from "@/components/organisms/events-table/events-table";
import { CreateEventModal } from "@/components/organisms/create-event-modal/create-event-modal";
import { createClient } from "@/lib/supabase/client";
import { eventsService } from "@/lib/services/supabase";
import type { Event } from "@/types/entities";

export default function EventsPage(): React.ReactElement {
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const supabase = createClient();

  const fetchEvents = useCallback(async () => {
    setLoading(true);
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      setError("Please sign in to view your events.");
      setLoading(false);
      return;
    }

    const { data, error } = await eventsService.getEventsByOrganizer(
      supabase,
      user.id,
    );

    if (error) {
      setError(error);
    } else {
      setEvents(data || []);
    }
    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    fetchEvents();
  }, [fetchEvents]);

  return (
    <div className='max-w-6xl mx-auto'>
      <div className='flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8'>
        <div>
          <h1 className='text-3xl font-bold tracking-tight text-foreground mb-1'>
            Events
          </h1>
          <p className='text-muted-foreground'>
            Manage your upcoming and past events.
          </p>
        </div>
        <Button variant='primary' onClick={() => setIsModalOpen(true)}>
          Create Event
        </Button>
      </div>

      <div className='bg-[#141414] border border-border rounded-xl overflow-hidden'>
        {loading ? (
          <div className='p-12 text-center text-muted-foreground animate-pulse'>
            Loading events...
          </div>
        ) : error ? (
          <div className='p-12 text-center text-red-500'>{error}</div>
        ) : (
          <EventsTable
            events={events}
            onCreateClick={() => setIsModalOpen(true)}
          />
        )}
      </div>

      <CreateEventModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSuccess={fetchEvents}
      />
    </div>
  );
}
