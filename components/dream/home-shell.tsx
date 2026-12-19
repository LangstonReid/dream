"use client";

import {
  Home as HomeIcon,
  LifeBuoy,
  type LucideIcon,
  MessageCircle,
  Sparkles,
  UserRound,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { home } from "@/lib/copy/home";

import { useHomeBase } from "./home-base";
import { Wordmark } from "./primitives";

type NavItem = {
  href: string;
  label: string;
  short: string;
  icon: LucideIcon;
};

/** The demo has no messages page, so its menu leaves that item out. */
function navFor(base: string, demo: boolean): NavItem[] {
  const items: NavItem[] = [
    { href: base, label: home.nav.home, short: home.nav.home, icon: HomeIcon },
    {
      href: `${base}/matches`,
      label: home.nav.matches,
      short: home.nav.matches,
      icon: Sparkles,
    },
    {
      href: `${base}/messages`,
      label: home.nav.messages,
      short: home.nav.messages,
      icon: MessageCircle,
    },
    {
      href: `${base}/dreams`,
      label: home.nav.entries,
      short: home.nav.entries_short,
      icon: UserRound,
    },
  ];
  return demo ? items.filter((i) => !i.href.endsWith("/messages")) : items;
}

/** The avatar button and its menu: account, switch to organizer, sign out. */
function AccountMenu({
  firstName,
  isOrganizer,
  placement,
  showName,
}: {
  firstName: string;
  isOrganizer: boolean;
  placement: "above" | "below";
  showName: boolean;
}): React.ReactElement {
  const router = useRouter();
  const { demo } = useHomeBase();
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  async function signOut() {
    await fetch("/api/account/signout", { method: "POST" });
    router.push("/sign-in");
  }

  return (
    <div className="relative" ref={menuRef}>
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-3 rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary text-[13px] font-semibold text-white">
          {firstName.slice(0, 1).toUpperCase() || "D"}
        </span>
        {showName ? (
          <span className="min-w-0 text-left">
            <span className="block truncate text-[14px] font-medium text-foreground">
              {firstName}
            </span>
            <span className="block text-[12px] text-text-dim">
              {home.nav.role}
            </span>
          </span>
        ) : null}
      </button>
      {open ? (
        <div
          role="menu"
          className={[
            "absolute z-40 w-56 border border-border bg-surface p-1 shadow-[0_12px_32px_-16px_rgba(27,21,23,0.4)]",
            placement === "above"
              ? "bottom-[calc(100%+0.5rem)] left-0"
              : "right-0 mt-2",
          ].join(" ")}
        >
          {demo ? (
            <Link
              role="menuitem"
              href="/"
              className="block px-3 py-2 text-[14px] text-foreground no-underline hover:bg-hover"
            >
              {home.demo.exit}
            </Link>
          ) : (
            <Link
              role="menuitem"
              href="/home/account"
              className="block px-3 py-2 text-[14px] text-foreground no-underline hover:bg-hover"
              onClick={() => setOpen(false)}
            >
              {home.menu.account}
            </Link>
          )}
          {isOrganizer && !demo ? (
            <Link
              role="menuitem"
              href="/dashboard"
              className="block px-3 py-2 text-[14px] text-foreground no-underline hover:bg-hover"
            >
              {home.menu.switch_org}
            </Link>
          ) : null}
          {demo ? null : (
            <button
              role="menuitem"
              type="button"
              onClick={signOut}
              className="block w-full px-3 py-2 text-left text-[14px] text-foreground hover:bg-hover"
            >
              {home.menu.signout}
            </button>
          )}
        </div>
      ) : null}
    </div>
  );
}

/**
 * The frame for every /home page, laid out like the live.dream.inc attendee
 * portal: on large screens a left column with the wordmark, the four pages
 * and the account at the foot; on smaller screens a top bar with the account
 * and a tab bar along the bottom. Carries no event name and no organizer
 * colour, ever.
 */
export function HomeShell({
  firstName,
  isOrganizer,
  children,
}: {
  firstName: string;
  isOrganizer: boolean;
  children: React.ReactNode;
}): React.ReactElement {
  const pathname = usePathname();
  const { base, demo } = useHomeBase();
  const nav = navFor(base, demo);
  const isActive = (item: NavItem) =>
    item.href === base ? pathname === base : pathname.startsWith(item.href);

  return (
    <div className="min-h-screen">
      {demo ? (
        <p className="bg-primary-tint px-5 py-2 text-center text-[13px] text-primary lg:pl-[240px]">
          {home.demo.banner}
        </p>
      ) : null}

      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[240px] flex-col border-r border-border bg-[color:var(--paper-2)] px-4 py-6 lg:flex">
        <div className="px-3">
          <Wordmark href={base} />
          <p className="mt-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-text-dim">
            {home.nav.role}
          </p>
        </div>
        <nav className="mt-8 flex flex-col gap-1" aria-label={home.nav.label}>
          {nav.map((item) => {
            const Icon = item.icon;
            const active = isActive(item);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={[
                  "flex min-h-11 items-center gap-3 rounded-full px-3 text-[14px] no-underline transition-colors",
                  active
                    ? "bg-primary-tint font-semibold text-primary"
                    : "text-text-dim hover:bg-hover hover:text-foreground",
                ].join(" ")}
              >
                <Icon size={17} strokeWidth={1.6} />
                <span className="flex-1">{item.label}</span>
              </Link>
            );
          })}
        </nav>
        <Link
          href="/contact?topic=support"
          className="mt-auto flex min-h-11 items-center gap-3 rounded-full px-3 text-[14px] text-text-dim no-underline transition-colors hover:bg-hover hover:text-foreground"
        >
          <LifeBuoy size={17} strokeWidth={1.6} />
          {home.nav.help}
        </Link>
        <div className="px-3 pt-4">
          <AccountMenu
            firstName={firstName}
            isOrganizer={isOrganizer}
            placement="above"
            showName
          />
        </div>
      </aside>

      <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-border bg-[color:var(--paper)] px-5 lg:hidden">
        <Wordmark href={base} size={24} />
        <AccountMenu
          firstName={firstName}
          isOrganizer={isOrganizer}
          placement="below"
          showName={false}
        />
      </header>

      <div className="lg:pl-[240px]">
        <main className="mx-auto w-full max-w-[1120px] px-5 pb-28 pt-6 sm:px-8 lg:px-12 lg:py-12">
          {children}
        </main>
      </div>

      <nav
        aria-label={home.nav.tabs}
        className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-[color:var(--paper-2)] lg:hidden"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        <div
          className="grid h-16"
          style={{ gridTemplateColumns: `repeat(${nav.length}, 1fr)` }}
        >
          {nav.map((item) => {
            const Icon = item.icon;
            const active = isActive(item);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={[
                  "flex flex-col items-center justify-center gap-1 text-[11px] no-underline transition-colors hover:bg-hover",
                  active ? "font-medium text-foreground" : "text-text-dim",
                ].join(" ")}
              >
                <Icon size={19} strokeWidth={active ? 2 : 1.6} />
                {item.short}
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
