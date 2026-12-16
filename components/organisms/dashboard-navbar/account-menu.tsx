"use client";

import {
  ArrowLeftRight,
  LogOut,
  MoreHorizontal,
  UserRound,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { Avatar } from "@/components/atoms/avatar";
import { home } from "@/lib/copy/home";
import { useAuth } from "@/lib/hooks/use-auth";
import { useIsAttendee } from "@/lib/organizer/roles-context";

/**
 * The signed-in organizer's avatar and name, opening a menu with their details
 * and Sign Out. `compact` shows the first name only, for headers with little
 * room.
 */
export function AccountMenu({
  compact = false,
  placement = "below",
}: {
  compact?: boolean;
  /** "above" opens the menu upward from the left, for the sidebar foot. */
  placement?: "below" | "above";
}): React.ReactElement {
  const { user, profile, signOut } = useAuth();
  const isAttendee = useIsAttendee();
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
        <span
          className={
            compact
              ? "hidden text-[13px] font-semibold text-foreground sm:block"
              : "hidden max-w-[170px] truncate text-xs font-medium text-muted-foreground sm:block"
          }
        >
          {compact ? displayName.split(" ")[0] : displayName}
        </span>
        {!compact && (
          <MoreHorizontal size={18} className="text-muted-foreground" />
        )}
      </button>

      {menuOpen && (
        <div
          className={`absolute z-40 w-64 overflow-hidden rounded-lg border border-border bg-surface shadow-[var(--card-shadow)] ${
            placement === "above"
              ? "bottom-[calc(100%+0.5rem)] left-0"
              : "right-0 top-[calc(100%+0.5rem)]"
          }`}
        >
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
          <Link
            href="/dashboard/account"
            onClick={() => setMenuOpen(false)}
            className="flex w-full items-center gap-2 px-4 py-3 text-left text-sm font-semibold text-foreground transition-colors hover:bg-primary/5 hover:text-primary"
          >
            <UserRound size={15} />
            Account
          </Link>
          {isAttendee && (
            <Link
              href="/home"
              onClick={() => setMenuOpen(false)}
              className="flex w-full items-center gap-2 px-4 py-3 text-left text-sm font-semibold text-foreground transition-colors hover:bg-primary/5 hover:text-primary"
            >
              <ArrowLeftRight size={15} />
              {home.menu.switch_home}
            </Link>
          )}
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
  );
}
