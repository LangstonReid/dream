"use client";

import { ThemeToggle } from "@/components/atoms/theme-toggle/theme-toggle";

import { AccountMenu } from "./account-menu";

interface DashboardNavbarProps {
  /** Title shown on the left side of the bar */
  pageTitle: string;
  brandName?: string;
}

export function DashboardNavbar({
  pageTitle,
  brandName = "Dreams",
}: DashboardNavbarProps): React.ReactElement {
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

        <AccountMenu />
      </div>
    </header>
  );
}
