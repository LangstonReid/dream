import { ChevronDown } from "lucide-react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { formatCreatedDate } from "@/components/dream/event-stub";
import { HomeShell } from "@/components/dream/home-shell";
import { AttendeeDashboardTabs } from "@/components/organisms/attendee-dashboard-tabs/attendee-dashboard-tabs";
import { HostCard } from "@/components/organisms/host-card/host-card";
import { requirePerson, resolveRoles } from "@/lib/auth/person";
import { fill } from "@/lib/copy/account";
import { home } from "@/lib/copy/home";
import { loadAttendeeDashboard } from "@/lib/services/attendee-dashboard.service";
import { loadHostCard } from "@/lib/services/host-card.service";
import { createAdminClient } from "@/lib/supabase/admin";
import type { DbAttendee } from "@/types/database";

interface PageProps {
  params: Promise<{ eventId: string }>;
}

/**
 * One event inside Home. Dream-branded; the organizer's name, logo mark and
 * description appear as content, never as the page's brand.
 */
export default async function HomeEventPage({
  params,
}: PageProps): Promise<React.ReactElement> {
  const auth = await requirePerson();
  const { eventId } = await params;
  if (!auth.ok) redirect(`/sign-in?next=/home/events/${eventId}`);

  const admin = createAdminClient();
  const { data: attendee } = await admin
    .from("event_attendees")
    .select("*")
    .eq("event_id", eventId)
    .eq("person_id", auth.person.id)
    .eq("email_verified", true)
    .maybeSingle<DbAttendee>();
  if (!attendee) notFound();
  if (!attendee.onboarding_completed) redirect(`/event/${eventId}`);

  const [data, roles, host] = await Promise.all([
    loadAttendeeDashboard(eventId, attendee),
    resolveRoles(auth.userId, auth.person.email),
    loadHostCard(eventId),
  ]);
  const { event, profile } = data;
  const created = formatCreatedDate(event?.created_at ?? null);
  const firstName =
    auth.person.display_name?.split(/\s+/)[0] ??
    data.displayName.split(/\s+/)[0] ??
    "";

  return (
    <HomeShell firstName={firstName} isOrganizer={roles.organizer}>
      {/* While the Messages tab is open the page is exactly one window tall
          (the viewport minus the top bar and the page padding) and only the
          conversation list and the thread scroll, like a messaging app.
          Nothing is hidden: the panel marks itself with data-messages-open. */}
      <div className="group/page flex flex-col [&:has([data-messages-open])]:h-[calc(100dvh-8.5rem)] [&:has([data-messages-open])]:min-h-[20rem] [&:has([data-messages-open])]:overflow-hidden md:[&:has([data-messages-open])]:h-[calc(100dvh-7.75rem)] md:[&:has([data-messages-open])]:min-h-[34rem]">
        <div className="mb-6 flex shrink-0 flex-col gap-3 border-b border-border pb-6 group-has-[[data-messages-open]]/page:max-md:hidden md:flex-row md:items-end md:justify-between">
          <div className="min-w-0">
            <Link
              href="/home"
              className="dream-label no-underline hover:text-foreground"
            >
              ← {home.nav.home}
            </Link>
            <h1 className="font-display mt-2 truncate text-[36px] leading-[1.05] tracking-[-0.01em] text-foreground sm:text-[44px]">
              {event?.name ?? "Event"}
            </h1>
            <p className="mt-2 flex flex-wrap items-center gap-x-2 text-[14px] text-text-dim">
              {event?.logo_url ? (
                // biome-ignore lint/performance/noImgElement: organizer logo, small mark only
                <img
                  src={event.logo_url}
                  alt=""
                  className="h-6 w-6 rounded-sm object-contain"
                />
              ) : null}
              <span>{host?.displayName ?? "Your host"}</span>
              {created ? (
                <span>· {fill(home.events.created, { date: created })}</span>
              ) : null}
              {event?.location ? <span>· {event.location}</span> : null}
            </p>
          </div>
        </div>
        {host ? (
          // Closed by default so the page opens on the matches and messages.
          <details className="group shrink-0 group-has-[[data-messages-open]]/page:max-md:hidden">
            <summary className="mb-6 flex cursor-pointer list-none items-center justify-between gap-4 border border-border bg-surface px-5 py-3 group-open:mb-2 [&::-webkit-details-marker]:hidden">
              <span className="text-[14px] text-text-dim">
                {home.host.label}{" "}
                <span className="font-medium text-foreground">
                  {host.displayName}
                </span>
              </span>
              <ChevronDown
                size={18}
                className="shrink-0 text-text-dim transition-transform group-open:rotate-180"
              />
            </summary>
            <HostCard host={host} />
          </details>
        ) : null}
        <div className="flex min-h-0 flex-1 flex-col [&_.bg-background]:bg-transparent">
          <AttendeeDashboardTabs
            eventId={eventId}
            token=""
            attendeeId={attendee.id}
            eventName={event?.name ?? "Your event"}
            eventCategory={event?.category ?? null}
            eventDescription={event?.description ?? null}
            eventCreatedAt={event?.created_at ?? null}
            eventLocation={event?.location ?? null}
            eventHostName={host?.displayName ?? null}
            eventAttendeeCap={event?.attendee_cap ?? null}
            displayName={data.displayName}
            attendeeEmail={attendee.email}
            occupation={profile?.occupation ?? null}
            personalLink={profile?.personal_link ?? null}
            photoUrl={profile?.photo_url ?? null}
            oneLiner={profile?.one_liner ?? null}
            phone={profile?.phone ?? null}
            accentColor="#5B3BE8"
            dreams={data.dreams}
            gives={data.gives}
            matches={data.matchViews}
            presenceList={data.presenceList}
            totalPeerCount={data.totalPeerCount}
          />
        </div>
      </div>
    </HomeShell>
  );
}
