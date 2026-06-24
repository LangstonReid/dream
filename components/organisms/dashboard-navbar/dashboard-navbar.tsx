"use client";

import { Menu } from "lucide-react";

import { Avatar } from "@/components/atoms/avatar";
import { useAuth } from "@/lib/hooks/use-auth";

interface DashboardNavbarProps {
  /** Title shown on the left side of the bar */
  pageTitle: string;
  /** Called when the mobile hamburger is clicked */
  onMenuToggle?: () => void;
  /** Whether the sidebar drawer is currently open */
  isMenuOpen?: boolean;
}

export function DashboardNavbar({
  pageTitle,
  onMenuToggle,
  isMenuOpen = false,
}: DashboardNavbarProps): React.ReactElement {
  const { user, profile } = useAuth();

  return (
    <header className="sticky top-0 z-30 w-full border-b border-border bg-white/90 backdrop-blur-md lg:hidden">
      <div className="flex items-center gap-4 px-4 py-3 sm:px-6">
        {/* Mobile hamburger */}
        <button
          type="button"
          onClick={onMenuToggle}
          className="-ml-1 flex h-10 w-10 items-center justify-center rounded-md text-muted-foreground transition-all duration-200 ease-out hover:bg-black/5 hover:text-foreground active:scale-95"
          aria-label="Open sidebar"
          aria-expanded={isMenuOpen}
        >
          <span
            className={[
              "flex transition-transform duration-300 ease-out",
              isMenuOpen ? "rotate-90 scale-90" : "rotate-0 scale-100",
            ].join(" ")}
          >
            <Menu size={24} />
          </span>
        </button>

        {/* Page title */}
        <div className="flex-1">
          <h1 className="text-base font-semibold text-foreground tracking-tight">
            {pageTitle}
          </h1>
        </div>

        {/* Right actions */}
        <div className="flex items-center gap-3">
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
