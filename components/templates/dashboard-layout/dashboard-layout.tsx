"use client";

import { useState, useCallback, useEffect } from "react";
import { useRouter, usePathname } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";

import { CreateEventModal } from "@/components/organisms/create-event-modal/create-event-modal";
import { DashboardSidebar } from "@/components/organisms/dashboard-sidebar/dashboard-sidebar";
import { useAuth } from "@/lib/hooks/use-auth";
import { useEvents } from "@/lib/hooks/use-events";
import { queryKeys } from "@/lib/query-keys";
import type { Event } from "@/types/entities";

interface DashboardLayoutProps {
  children: React.ReactNode;
  pageTitle: string;
  brandName?: string;
}

export function DashboardLayout({
  children,
  pageTitle,
  brandName,
}: DashboardLayoutProps): React.ReactElement {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { events, selectedEvent, setSelectedEvent, loading: eventsLoading } = useEvents(user?.id);
  const router = useRouter();
  const pathname = usePathname();
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [createModalOpen, setCreateModalOpen] = useState(false);

  const handleMenuToggle = useCallback(() => {
    setMobileSidebarOpen((prev) => !prev);
  }, []);

  const handleOverlayClick = useCallback(() => {
    setMobileSidebarOpen(false);
  }, []);

  // Sync the sidebar selection from the URL whenever it points at a specific
  // event. This covers navigation from the overview page, deep links, and the
  // browser back/forward buttons — anything that doesn't go through the dropdown.
  useEffect(() => {
    const match = pathname.match(/^\/dashboard\/events\/([^/]+)/);
    const urlEventId = match?.[1];
    if (!urlEventId || events.length === 0) return;
    if (selectedEvent?.id === urlEventId) return;
    const fromUrl = events.find((e) => e.id === urlEventId);
    if (fromUrl) setSelectedEvent(fromUrl);
  }, [pathname, events, selectedEvent?.id, setSelectedEvent]);

  const handleSelectEvent = useCallback((event: Event) => {
    setSelectedEvent(event);
    const match = pathname.match(/^\/dashboard\/events\/[^/]+(\/[^?#]*)?/);
    if (match) {
      const subPath = match[1] ?? '';
      router.push(`/dashboard/events/${event.id}${subPath}`);
    }
  }, [setSelectedEvent, pathname, router]);

  const handleModalSuccess = useCallback((event: Event) => {
    setCreateModalOpen(false);
    queryClient.invalidateQueries({ queryKey: queryKeys.events.all });
    if (user?.id) {
      queryClient.invalidateQueries({ queryKey: queryKeys.events.byOrganizer(user.id) });
    }
    setSelectedEvent(event);
    router.push(`/dashboard/events/${event.id}`);
  }, [queryClient, user?.id, setSelectedEvent, router]);

  return (
    <div className='flex max-h-screen bg-background text-foreground'>
      {/* ── Desktop Sidebar (always visible >= lg) ───────────── */}
      <div className='hidden lg:flex'>
        <DashboardSidebar
          brandName={brandName}
          onCreateEvent={() => setCreateModalOpen(true)}
          events={events}
          eventsLoading={eventsLoading}
          selectedEvent={selectedEvent}
          onSelectEvent={handleSelectEvent}
        />
      </div>

      {/* ── Mobile Sidebar Drawer ────────────────────────────── */}
      {mobileSidebarOpen && (
        <>
          {/* Overlay */}
          <div
            className='fixed inset-0 z-40 bg-black/60 backdrop-blur-sm lg:hidden'
            onClick={handleOverlayClick}
            aria-hidden='true'
          />
          {/* Drawer */}
          <div className='fixed left-0 top-0 z-50 h-full lg:hidden animate-[slideInLeft_0.25s_ease-out_both]'>
            <DashboardSidebar
              brandName={brandName}
              onCreateEvent={() => setCreateModalOpen(true)}
              events={events}
              eventsLoading={eventsLoading}
              selectedEvent={selectedEvent}
              onSelectEvent={handleSelectEvent}
            />
          </div>
        </>
      )}

      {/* ── Content area ─────────────────────────────────────── */}
      <div className='flex flex-1 flex-col min-w-0 overflow-hidden'>
        <main className='flex-1 overflow-y-auto px-6 py-8 lg:px-8'>
          {children}
        </main>
      </div>

      <CreateEventModal
        isOpen={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        onSuccess={handleModalSuccess}
      />
    </div>
  );
}
