"use client";

/**
 * The organizer's account.
 *
 * Reached from the avatar in every dashboard header. It borrows the same
 * header shell minus the event tabs, so moving between an event and account
 * settings never changes the furniture. Profile, password and devices belong
 * to the person; plan and billing belong to their organization.
 */

import {
  AlertTriangle,
  Bell,
  ChevronLeft,
  CreditCard,
  Palette,
  ShieldCheck,
  Sparkles,
  User,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { Avatar } from "@/components/atoms/avatar";
import { ThemeToggle } from "@/components/atoms/theme-toggle/theme-toggle";
import { BillingSection } from "@/components/organisms/organizer-account/billing-section";
import { DangerSection } from "@/components/organisms/organizer-account/danger-section";
import { NotificationsSection } from "@/components/organisms/organizer-account/notifications-section";
import { ProfileSection } from "@/components/organisms/organizer-account/profile-section";
import { SecuritySection } from "@/components/organisms/organizer-account/security-section";
import { Card } from "@/components/organisms/organizer-account/ui";
import { OrganizerAppearanceControls } from "@/components/organisms/organizer-appearance-controls";
import { organizerAccount as copy } from "@/lib/copy/organizer-account";
import { useAuth } from "@/lib/hooks/use-auth";
import { AppearanceProvider } from "@/lib/organizer/appearance";

const SECTIONS = [
  { id: "profile", label: copy.sections.profile, icon: User },
  { id: "security", label: copy.sections.security, icon: ShieldCheck },
  { id: "notifications", label: copy.sections.notifications, icon: Bell },
  { id: "appearance", label: copy.sections.appearance, icon: Palette },
  { id: "billing", label: copy.sections.billing, icon: CreditCard },
  { id: "danger", label: copy.sections.danger, icon: AlertTriangle },
] as const;

type SectionId = (typeof SECTIONS)[number]["id"];

export default function AccountPage(): React.ReactElement {
  const { user, profile } = useAuth();
  const [section, setSection] = useState<SectionId>("profile");

  return (
    <AppearanceProvider>
      <div className="min-h-screen bg-background">
        <header className="sticky top-0 z-30 w-full border-b border-border bg-surface/95 backdrop-blur">
          <div className="flex h-16 items-center gap-3 px-4 sm:px-6 lg:px-8">
            <Link
              href="/dashboard"
              aria-label={copy.homeLabel}
              className="shrink-0 text-primary transition-opacity hover:opacity-80 lg:hidden"
            >
              <Sparkles size={22} strokeWidth={2.2} />
            </Link>
            <Link
              href="/dashboard"
              className="inline-flex shrink-0 items-center gap-1 text-[13px] font-medium text-muted-foreground transition-colors hover:text-foreground lg:hidden"
            >
              <ChevronLeft size={15} />
              {copy.backToEvents}
            </Link>
            <h1 className="flex-1 text-[15px] font-bold text-heading">
              {copy.title}
            </h1>
            <span className="contents lg:hidden">
              <ThemeToggle />
              <Avatar
                name={profile?.name}
                email={user?.email}
                photoUrl={profile?.photoUrl ?? null}
                size="sm"
              />
            </span>
          </div>
        </header>

        <main className="mx-auto grid max-w-[1100px] gap-8 px-4 py-8 sm:px-6 lg:grid-cols-[220px_minmax(0,1fr)] lg:px-8">
          <nav
            aria-label={copy.title}
            className="lg:sticky lg:top-24 lg:self-start"
          >
            <ul className="flex gap-1 overflow-x-auto lg:block lg:space-y-0.5 lg:overflow-visible">
              {SECTIONS.map((item) => {
                const Icon = item.icon;
                const isActive = section === item.id;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => setSection(item.id)}
                      aria-current={isActive ? "page" : undefined}
                      className={[
                        "flex w-full shrink-0 items-center gap-2.5 whitespace-nowrap rounded-sm px-3 py-2 text-left text-[13px] font-semibold transition-colors",
                        isActive
                          ? "bg-primary-tint text-primary"
                          : "text-muted-foreground hover:bg-hover hover:text-foreground",
                      ].join(" ")}
                    >
                      <Icon size={15} className="shrink-0" />
                      {item.label}
                    </button>
                  </li>
                );
              })}
            </ul>
          </nav>

          <div className="min-w-0 space-y-6">
            {section === "profile" && <ProfileSection />}
            {section === "security" && <SecuritySection />}
            {section === "notifications" && <NotificationsSection />}
            {section === "appearance" && (
              <Card
                title={copy.appearance.title}
                description={copy.appearance.description}
              >
                <div className="max-w-sm">
                  <OrganizerAppearanceControls />
                </div>
              </Card>
            )}
            {section === "billing" && <BillingSection />}
            {section === "danger" && <DangerSection />}
          </div>
        </main>
      </div>
    </AppearanceProvider>
  );
}
