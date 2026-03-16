"use client";

import { useState, useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { CreateEventModal } from "@/components/organisms/create-event-modal/create-event-modal";
import { DashboardSidebar } from "@/components/organisms/dashboard-sidebar/dashboard-sidebar";
import { useAuth } from "@/lib/hooks/use-auth";
import { queryKeys } from "@/lib/query-keys";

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
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [createModalOpen, setCreateModalOpen] = useState(false);

  const handleMenuToggle = useCallback(() => {
    setMobileSidebarOpen((prev) => !prev);
  }, []);

  const handleOverlayClick = useCallback(() => {
    setMobileSidebarOpen(false);
  }, []);

  const handleModalSuccess = useCallback(() => {
    setCreateModalOpen(false);
    queryClient.invalidateQueries({ queryKey: queryKeys.events.all });
    if (user?.id) {
      queryClient.invalidateQueries({ queryKey: queryKeys.events.byOrganizer(user.id) });
    }
  }, [queryClient, user?.id]);

  return (
    <div className='flex max-h-screen bg-[#0b0b0b] text-foreground'>
      {/* ── Desktop Sidebar (always visible >= lg) ───────────── */}
      <div className='hidden lg:flex'>
        <DashboardSidebar
          brandName={brandName}
          onCreateEvent={() => setCreateModalOpen(true)}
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
