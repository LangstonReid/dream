"use client";

import { Menu, Bell } from "lucide-react";

import { Avatar } from "@/components/atoms/avatar";
import { useAuth } from "@/lib/hooks/use-auth";

interface DashboardNavbarProps {
  /** Title shown on the left side of the bar */
  pageTitle: string;
  /** Called when the mobile hamburger is clicked */
  onMenuToggle?: () => void;
}

export function DashboardNavbar({
  pageTitle,
  onMenuToggle,
}: DashboardNavbarProps): React.ReactElement {
  const { user, profile } = useAuth();

  return (
    <header className="sticky top-0 z-30 w-full border-b border-border bg-white/80 backdrop-blur-md">
      <div className="flex items-center gap-4 px-6 py-3">
        {/* Mobile hamburger */}
        <button
          type="button"
          onClick={onMenuToggle}
          className="flex items-center justify-center w-8 h-8 rounded-md text-muted-foreground hover:text-foreground hover:bg-black/5 transition-colors lg:hidden"
          aria-label="Toggle sidebar"
        >
          <Menu size={20} />
        </button>

        {/* Page title */}
        <div className="flex-1">
          <h1 className="text-base font-semibold text-foreground tracking-tight">
            {pageTitle}
          </h1>
        </div>

        {/* Right actions */}
        <div className="flex items-center gap-3">
          {/* Notification bell */}
          <button
            type="button"
            className="relative flex items-center justify-center w-9 h-9 rounded-lg text-muted-foreground hover:text-foreground hover:bg-black/5 transition-colors"
            aria-label="Notifications"
          >
            <Bell size={18} />
            {/* Dot indicator */}
            <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-primary border-2 border-white" />
          </button>

          {/* User avatar */}
          <div className="flex items-center gap-2">
            <Avatar
              photoUrl={profile?.photoUrl}
              name={profile?.name}
              email={user?.email}
              size="sm"
            />
            <span className="hidden sm:block text-xs text-muted-foreground max-w-[140px] truncate">
              {profile?.name ?? user?.email}
            </span>
          </div>
        </div>
      </div>
    </header>
  );
}
