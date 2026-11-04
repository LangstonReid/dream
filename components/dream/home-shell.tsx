"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { home } from "@/lib/copy/home";

import { useHomeBase } from "./home-base";
import { Wordmark } from "./primitives";

/** The demo has no messages page, so its menu leaves that item out. */
function navFor(base: string, demo: boolean) {
  const items = [
    { href: base, label: home.nav.home },
    { href: `${base}/matches`, label: home.nav.matches },
    { href: `${base}/messages`, label: home.nav.messages },
    { href: `${base}/dreams`, label: home.nav.entries },
  ];
  return demo ? items.filter((i) => !i.href.endsWith("/messages")) : items;
}

/**
 * Header for every /home page: wordmark, four nav items, avatar menu.
 * Carries no event name and no organizer colour, ever.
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
  const router = useRouter();
  const { base, demo } = useHomeBase();
  const NAV = navFor(base, demo);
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
    <div className="flex min-h-screen flex-col">
      {demo ? (
        <p className="bg-primary-tint px-5 py-2 text-center text-[13px] text-primary">
          {home.demo.banner}
        </p>
      ) : null}
      <header className="sticky top-0 z-20 border-b border-border bg-[color:var(--paper)]/95 backdrop-blur">
        <div className="mx-auto flex h-[60px] w-full max-w-[1180px] items-center justify-between gap-6 px-5 sm:px-8">
          <Wordmark href={base} />
          <nav className="hidden items-center gap-1 md:flex" aria-label="Home">
            {NAV.map((item) => {
              const active =
                item.href === base
                  ? pathname === base
                  : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={[
                    "rounded-full px-3.5 py-1.5 text-[14px] font-medium no-underline transition-colors",
                    active
                      ? "bg-primary-tint text-primary"
                      : "text-text-dim hover:bg-hover hover:text-foreground",
                  ].join(" ")}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
          <div className="relative" ref={menuRef}>
            <button
              type="button"
              aria-haspopup="menu"
              aria-expanded={open}
              onClick={() => setOpen((o) => !o)}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-primary text-[13px] font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              {firstName.slice(0, 1).toUpperCase() || "D"}
            </button>
            {open ? (
              <div
                role="menu"
                className="absolute right-0 mt-2 w-56 border border-border bg-surface p-1 shadow-[0_12px_32px_-16px_rgba(27,21,23,0.4)]"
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
        </div>
        <nav
          className="flex gap-1 overflow-x-auto px-3 pb-2 md:hidden"
          aria-label="Home sections"
        >
          {NAV.map((item) => {
            const active =
              item.href === base
                ? pathname === base
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={[
                  "whitespace-nowrap rounded-full px-3 py-1.5 text-[13px] font-medium no-underline",
                  active ? "bg-primary-tint text-primary" : "text-text-dim",
                ].join(" ")}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
      </header>
      <main className="mx-auto w-full max-w-[1180px] flex-1 px-5 py-4 sm:px-8 md:py-8">
        {children}
      </main>
    </div>
  );
}
