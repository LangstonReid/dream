"use client";

import { usePathname } from "next/navigation";

import { DashboardNavbar } from "@/components/organisms/dashboard-navbar/dashboard-navbar";
import { OrganizerSidebar } from "./organizer-sidebar";

interface DashboardLayoutProps {
  children: React.ReactNode;
  pageTitle: string;
  brandName?: string;
}

/**
 * Routes that render their own header, so the layout does not stack its navbar
 * on top of it.
 */
const SELF_HEADED = [
  /^\/dashboard$/,
  /^\/dashboard\/account$/,
  /^\/dashboard\/events\/[^/]+(\/(analytics|members|matches|dreams|gives))?$/,
];

export function DashboardLayout({
  children,
  pageTitle,
  brandName,
}: DashboardLayoutProps): React.ReactElement {
  const pathname = usePathname();
  const selfHeaded = SELF_HEADED.some((pattern) => pattern.test(pathname));
  const isEventDetailRoute = pathname.startsWith("/dashboard/events/");
  // `relative` so visually hidden (sr-only, absolutely positioned) labels stay
  // inside the scroll area instead of stretching it past the real content.
  const mainClassName =
    isEventDetailRoute || selfHeaded
      ? "relative flex-1 overflow-y-auto"
      : "relative flex-1 overflow-y-auto px-4 py-6 sm:px-6 lg:px-8 lg:py-8";

  return (
    <div className="flex max-h-screen bg-background text-foreground">
      <OrganizerSidebar />
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {!selfHeaded && (
          <div className="lg:hidden">
            <DashboardNavbar pageTitle={pageTitle} brandName={brandName} />
          </div>
        )}

        <main className={mainClassName}>{children}</main>
      </div>
    </div>
  );
}
