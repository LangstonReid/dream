"use client";

import { usePathname } from "next/navigation";

import { DashboardNavbar } from "@/components/organisms/dashboard-navbar/dashboard-navbar";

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
  const pathname = usePathname();
  const isEventDetailRoute = pathname.startsWith("/dashboard/events/");
  const mainClassName = isEventDetailRoute
    ? "flex-1 overflow-y-auto"
    : "flex-1 overflow-y-auto px-4 py-6 sm:px-6 lg:px-8 lg:py-8";

  return (
    <div className="flex max-h-screen bg-background text-foreground">
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <DashboardNavbar pageTitle={pageTitle} brandName={brandName} />

        <main className={mainClassName}>{children}</main>
      </div>
    </div>
  );
}
