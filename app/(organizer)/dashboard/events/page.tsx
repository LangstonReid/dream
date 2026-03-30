"use client";

import { useState } from "react";
import { Button } from "@/components/atoms/button/button";
import { EventsTable } from "@/components/organisms/events-table/events-table";
import { CreateEventModal } from "@/components/organisms/create-event-modal/create-event-modal";
import { useAuth } from "@/lib/hooks/use-auth";
import { useEventsByOrganizer } from "@/lib/hooks/use-events";

export default function EventsPage(): React.ReactElement {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const { user } = useAuth();
  const { data: events = [], isLoading, isError } = useEventsByOrganizer(user?.id);

  return (
    <div className='max-w-6xl mx-auto'>
      <div className='flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8'>
        <div>
          <h1 className='text-3xl font-bold tracking-tight bg-gradient-to-r from-primary via-[#fb923c] to-foreground bg-clip-text text-transparent mb-1'>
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

      <div className='bg-white border border-border rounded-xl overflow-hidden'>
        {isLoading ? (
          <div className='p-12 text-center text-muted-foreground animate-pulse'>
            Loading events...
          </div>
        ) : isError ? (
          <div className='p-12 text-center text-red-500'>
            Failed to load events. Please try again.
          </div>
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
        onSuccess={() => setIsModalOpen(false)}
      />
    </div>
  );
}
