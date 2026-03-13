'use client';

import { useEffect, useState, useCallback } from 'react';

import { createClient } from '@/lib/supabase/client';
import type { Event } from '@/types/entities';

interface UseEventsReturn {
  events: Event[];
  loading: boolean;
  selectedEvent: Event | null;
  setSelectedEvent: (event: Event) => void;
}

/**
 * Fetches events for the currently authenticated organizer and persists the
 * selected event in sessionStorage so the selection survives page navigations.
 */
export function useEvents(): UseEventsReturn {
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedEvent, setSelectedEventState] = useState<Event | null>(null);

  useEffect(() => {
    const supabase = createClient();

    async function load() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { setLoading(false); return; }

      const { data, error } = await supabase
        .from('events')
        .select('*')
        .eq('organizer_id', user.id)
        .order('created_at', { ascending: false });

      if (!error && data && data.length > 0) {
        // Map raw db rows to camelCase entities
        const mapped: Event[] = data.map((e) => ({
          id: e.id,
          tenantId: e.tenant_id,
          organizerId: e.organizer_id,
          name: e.name,
          description: e.description,
          category: e.category,
          attendeeCap: e.attendee_cap,
          status: e.status,
          createdAt: e.created_at,
        }));
        setEvents(mapped);

        // Restore previously selected event from session storage
        const savedId = sessionStorage.getItem('selectedEventId');
        const restored = savedId ? mapped.find((ev) => ev.id === savedId) : null;
        setSelectedEventState(restored ?? mapped[0]);
      }

      setLoading(false);
    }

    load();
  }, []);

  const setSelectedEvent = useCallback((event: Event) => {
    setSelectedEventState(event);
    sessionStorage.setItem('selectedEventId', event.id);
  }, []);

  return { events, loading, selectedEvent, setSelectedEvent };
}
