"use client";

import { LogOut, MoreHorizontal } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { Avatar } from "@/components/atoms/avatar";
import { ThemeToggle } from "@/components/atoms/theme-toggle/theme-toggle";
import { useAuth } from "@/lib/hooks/use-auth";

interface DashboardNavbarProps {
  /** Title shown on the left side of the bar */
  pageTitle: string;
  brandName?: string;
}

export function DashboardNavbar({
  pageTitle,
  brandName = "Dreams",
}: DashboardNavbarProps): React.ReactElement {
  const { user, profile, signOut } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const displayName = profile?.name ?? user?.email ?? "Organizer";
  const displayEmail = user?.email ?? profile?.email ?? "";

  useEffect(() => {
    function handlePointerDown(event: MouseEvent) {
      if (!menuRef.current?.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    }

    if (menuOpen) {
      document.addEventListener("mousedown", handlePointerDown);
    }

    return () => document.removeEventListener("mousedown", handlePointerDown);
  }, [menuOpen]);

  return (
    <header className="sticky top-0 z-30 w-full border-b border-border bg-surface/95 backdrop-blur-md">
      <div className="flex min-h-16 items-center gap-4 px-4 py-3 sm:px-6 lg:px-8">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <div className="flex shrink-0 items-center gap-2">
            <img
              src="/brand/wordmark/logo-dark.svg"
              alt="Dream"
              className="h-8 w-auto shrink-0 dark:hidden"
            />
            <img
              src="/brand/wordmark/logo-light.svg"
              alt="Dream"
              className="hidden h-8 w-auto shrink-0 dark:block"
            />
          </div>
          <span className="sr-only">{pageTitle}</span>
        </div>

        <ThemeToggle />

        <div ref={menuRef} className="relative flex items-center gap-2">
          <button
            type="button"
            onClick={() => setMenuOpen((open) => !open)}
            className="flex items-center gap-2 rounded-full border border-transparent px-1.5 py-1 transition-colors hover:border-border hover:bg-hover"
            aria-label="Open account menu"
            aria-expanded={menuOpen}
          >
            <Avatar
              photoUrl={profile?.photoUrl}
              name={profile?.name}
              email={user?.email}
              size="sm"
            />
            <span className="hidden max-w-[170px] truncate text-xs font-medium text-muted-foreground sm:block">
              {displayName}
            </span>
            <MoreHorizontal size={18} className="text-muted-foreground" />
          </button>

          {menuOpen && (
            <div className="absolute right-0 top-[calc(100%+0.5rem)] z-40 w-64 overflow-hidden rounded-lg border border-border bg-surface shadow-[var(--card-shadow)]">
              <div className="border-b border-border px-4 py-3">
                <p className="truncate text-sm font-semibold text-foreground">
                  {displayName}
                </p>
                {displayEmail && (
                  <p className="mt-0.5 truncate text-xs text-muted-foreground">
                    {displayEmail}
                  </p>
                )}
                <p className="mt-1 text-[11px] font-medium uppercase tracking-[0.12em] text-muted-foreground">
                  Organizer
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  void signOut();
                }}
                className="flex w-full items-center gap-2 px-4 py-3 text-left text-sm font-semibold text-foreground transition-colors hover:bg-primary/5 hover:text-primary"
              >
                <LogOut size={15} />
                Sign Out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
