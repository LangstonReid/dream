"use client";

import {
  ArrowLeftRight,
  Calendar,
  LayoutGrid,
  Menu,
  Users,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

import { Avatar } from "@/components/atoms/avatar";
import { Button } from "@/components/atoms/button/button";
import { ThemeToggle } from "@/components/atoms/theme-toggle/theme-toggle";
import { useAuth } from "@/lib/hooks/use-auth";

interface AdminDashboardLayoutProps {
  children: React.ReactNode;
  pageTitle: string;
}

const NAV_ITEMS = [
  { href: "/admin", label: "Dashboard", icon: LayoutGrid, exact: true },
  { href: "/admin/events", label: "Events", icon: Calendar, exact: false },
  { href: "/admin/attendees", label: "Attendees", icon: Users, exact: false },
  {
    href: "/admin/matches",
    label: "Matches",
    icon: ArrowLeftRight,
    exact: false,
  },
];

function isNavActive(pathname: string, href: string, exact: boolean): boolean {
  return exact
    ? pathname === href || pathname === `${href}/`
    : pathname === href || pathname.startsWith(`${href}/`);
}

function AdminSidebar(): React.ReactElement {
  const pathname = usePathname();
  const { user, profile, signOut } = useAuth();
  const [pendingHref, setPendingHref] = useState<string | null>(null);

  useEffect(() => {
    if (!pendingHref) return;
    const pendingItem = NAV_ITEMS.find((item) => item.href === pendingHref);
    if (
      pendingItem &&
      isNavActive(pathname, pendingItem.href, pendingItem.exact)
    ) {
      setPendingHref(null);
    }
  }, [pendingHref, pathname]);

  const activePathname = pendingHref ?? pathname;

  return (
    <aside className="flex min-h-screen w-64 flex-col border-r border-border-strong bg-surface-2 text-muted-foreground">
      {/* Logo */}
      <div className="border-b border-border-strong px-5 py-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <img
              src="/brand/wordmark/logo-dark.svg"
              alt="Dream"
              className="h-8 w-auto dark:hidden"
            />
            <img
              src="/brand/wordmark/logo-light.svg"
              alt="Dream"
              className="hidden h-8 w-auto dark:block"
            />
            <p className="mt-2 text-[11px] font-semibold uppercase tracking-[0.22em] text-text-faint">
              Super Admin
            </p>
          </div>
          <ThemeToggle />
        </div>
      </div>

      {/* Nav */}
      <nav
        className="flex-1 space-y-0.5 px-3 py-2"
        aria-label="Admin navigation"
      >
        {NAV_ITEMS.map(({ href, label, icon: Icon, exact }) => {
          const isActive = isNavActive(activePathname, href, exact);
          return (
            <Link
              key={href}
              href={href}
              onClick={() => setPendingHref(href)}
              className={[
                "relative flex items-center gap-3 rounded-sm border border-transparent px-3 py-2.5 text-sm font-medium transition-colors duration-200",
                isActive
                  ? "border-primary-tint-bd bg-primary-tint text-primary before:absolute before:left-[-13px] before:top-0 before:h-full before:w-1 before:bg-primary"
                  : "text-text-faint hover:bg-surface hover:text-foreground",
              ].join(" ")}
            >
              <Icon
                size={17}
                strokeWidth={1.8}
                className={isActive ? "text-primary" : "text-text-faint"}
              />
              <span>{label}</span>
            </Link>
          );
        })}
      </nav>

      {/* User pill */}
      <div className="border-t border-border-strong bg-surface/45 px-5 py-4">
        <div className="flex items-center gap-3 mb-3">
          <Avatar
            photoUrl={profile?.photoUrl}
            name={profile?.name}
            email={user?.email}
            size="sm"
          />
          <div className="flex-1 overflow-hidden">
            <p className="truncate text-xs font-semibold text-foreground">
              {profile?.name ?? user?.email}
            </p>
            <p className="text-[11px] text-text-faint">Super Admin</p>
          </div>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={signOut}
          className="w-full"
        >
          Sign Out
        </Button>
      </div>
    </aside>
  );
}

export function DashboardLayout({
  children,
  pageTitle,
}: AdminDashboardLayoutProps): React.ReactElement {
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  return (
    <div className="flex max-h-screen bg-background text-foreground">
      {/* Desktop sidebar */}
      <div className="hidden lg:flex">
        <AdminSidebar />
      </div>

      {/* Mobile sidebar drawer */}
      {mobileSidebarOpen && (
        <>
          <div
            className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm lg:hidden"
            onClick={() => setMobileSidebarOpen(false)}
            aria-hidden="true"
          />
          <div className="fixed left-0 top-0 z-50 h-full lg:hidden animate-[slideInLeft_0.25s_ease-out_both]">
            <AdminSidebar />
          </div>
        </>
      )}

      {/* Content area */}
      <div className="flex flex-1 flex-col min-w-0 overflow-hidden">
        {/* Mobile top bar */}
        <div className="flex items-center gap-3 px-4 py-3 border-b border-border bg-surface lg:hidden">
          <button
            type="button"
            onClick={() => setMobileSidebarOpen(true)}
            className="p-1.5 rounded-sm text-muted-foreground hover:text-foreground hover:bg-hover transition-colors"
            aria-label="Open menu"
          >
            <Menu size={20} />
          </button>
          <span className="text-sm font-semibold text-foreground">
            {pageTitle}
          </span>
          <div className="ml-auto">
            <ThemeToggle />
          </div>
        </div>

        <main className="flex-1 overflow-y-auto px-6 py-8 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
