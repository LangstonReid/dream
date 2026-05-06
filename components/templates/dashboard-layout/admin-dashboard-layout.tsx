"use client";

import { useState } from "react";
import {
  LayoutGrid,
  Layers,
  Menu,
  Calendar,
  Users,
  ArrowLeftRight,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { Avatar } from "@/components/atoms/avatar";
import { Button } from "@/components/atoms/button/button";
import { useAuth } from "@/lib/hooks/use-auth";

interface AdminDashboardLayoutProps {
  children: React.ReactNode;
  pageTitle: string;
}

const NAV_ITEMS = [
  { href: "/admin", label: "Overview", icon: LayoutGrid, exact: true },
  { href: "/admin/events", label: "Events", icon: Calendar, exact: false },
  { href: "/admin/attendees", label: "Attendees", icon: Users, exact: false },
  {
    href: "/admin/matches",
    label: "Matches",
    icon: ArrowLeftRight,
    exact: false,
  },
];

function AdminSidebar(): React.ReactElement {
  const pathname = usePathname();
  const { user, profile, signOut } = useAuth();

  return (
    <aside className="flex flex-col min-h-screen w-64 border-r border-border bg-white">
      {/* Logo */}
      <div className="px-5 py-5 border-b border-border flex items-center gap-2">
        <span className="w-8 h-8 rounded-lg bg-primary/20 flex items-center justify-center shrink-0 text-primary">
          <Layers size={16} />
        </span>
        <span className="text-lg font-bold tracking-tight bg-gradient-to-r from-primary via-[#fb923c] to-foreground bg-clip-text text-transparent">
          Dreams
        </span>
        <span className="ml-1 text-[10px] font-semibold uppercase tracking-widest text-primary/70 bg-primary/10 border border-primary/20 px-1.5 py-0.5 rounded">
          Admin
        </span>
      </div>

      {/* Nav */}
      <nav
        className="flex-1 py-2 px-3 space-y-0.5"
        aria-label="Admin navigation"
      >
        {NAV_ITEMS.map(({ href, label, icon: Icon, exact }) => {
          const isActive = exact
            ? pathname === href || pathname === `${href}/`
            : pathname === href || pathname.startsWith(`${href}/`);
          return (
            <Link
              key={href}
              href={href}
              className={[
                "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-200",
                isActive
                  ? "bg-primary/15 text-primary border border-primary/20"
                  : "text-muted-foreground hover:text-foreground hover:bg-black/5 border border-transparent",
              ].join(" ")}
            >
              <Icon size={17} />
              <span>{label}</span>
            </Link>
          );
        })}
      </nav>

      {/* User pill */}
      <div className="px-4 py-4 border-t border-border">
        <div className="flex items-center gap-3 mb-3">
          <Avatar
            photoUrl={profile?.photoUrl}
            name={profile?.name}
            email={user?.email}
            size="sm"
          />
          <div className="flex-1 overflow-hidden">
            <p className="text-xs font-semibold text-foreground truncate">
              {profile?.name ?? user?.email}
            </p>
            <p className="text-[11px] text-muted-foreground">Super Admin</p>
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
        <div className="flex items-center gap-3 px-4 py-3 border-b border-border bg-white lg:hidden">
          <button
            type="button"
            onClick={() => setMobileSidebarOpen(true)}
            className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-black/5 transition-colors"
            aria-label="Open menu"
          >
            <Menu size={20} />
          </button>
          <span className="text-sm font-semibold text-foreground">
            {pageTitle}
          </span>
        </div>

        <main className="flex-1 overflow-y-auto px-6 py-8 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
