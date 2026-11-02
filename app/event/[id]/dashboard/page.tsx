import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { WhitelabelHeader } from "@/components/atoms/whitelabel-header/whitelabel-header";
import { WhitelabelScope } from "@/components/atoms/whitelabel-scope/whitelabel-scope";
import { AttendeeDashboardTabs } from "@/components/organisms/attendee-dashboard-tabs/attendee-dashboard-tabs";
import {
  attendeeCookieName,
  findAttendeeRow,
  resolvePageToken,
} from "@/lib/auth/attendee";
import { getPerson } from "@/lib/auth/person";
import { DEFAULT_EVENT_ACCENT_COLOR } from "@/lib/constants";
import { loadAttendeeDashboard } from "@/lib/services/attendee-dashboard.service";
import { loadHostCard } from "@/lib/services/host-card.service";

interface PageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ token?: string; tab?: string; match?: string }>;
}

/**
 * Legacy attendee dashboard, white-labeled per event. Kept because it is the
 * destination in every email already sent. A person with a Dream account is
 * sent to the same room inside Home instead.
 */
export default async function AttendeeDashboardPage({
  params,
  searchParams,
}: PageProps): Promise<React.ReactElement> {
  const { id: eventId } = await params;
  const query = await searchParams;
  const cookieStore = await cookies();
  const resolved = resolvePageToken(
    eventId,
    query.token,
    cookieStore.get(attendeeCookieName(eventId))?.value,
    `/event/${eventId}/dashboard${query.tab ? `?tab=${query.tab}` : ""}`,
  );
  if (resolved.redirectTo) redirect(resolved.redirectTo);
  const token = resolved.token;

  // Dream accounts live at /home. Old links follow them there.
  const person = await getPerson();
  if (person) {
    const qs = new URLSearchParams();
    if (query.tab) qs.set("tab", query.tab);
    if (query.match) qs.set("match", query.match);
    redirect(`/home/events/${eventId}${qs.size ? `?${qs}` : ""}`);
  }

  const { data: attendee } = await findAttendeeRow(eventId, token);
  if (!attendee || !attendee.onboarding_completed) {
    redirect(`/event/${eventId}`);
  }

  const [data, host] = await Promise.all([
    loadAttendeeDashboard(eventId, attendee),
    loadHostCard(eventId),
  ]);
  const { event, profile } = data;
  const accentColor = event?.accent_color ?? DEFAULT_EVENT_ACCENT_COLOR;

  return (
    <WhitelabelScope
      accentColor={event?.accent_color}
      className="flex h-screen flex-col overflow-hidden bg-background"
    >
      <WhitelabelHeader
        logoUrl={event?.logo_url}
        eventName={event?.name}
        className="bg-surface border-b border-border/60"
      />
      <AttendeeDashboardTabs
        eventId={eventId}
        token={token ?? ""}
        attendeeId={attendee.id}
        eventName={event?.name ?? "Your Event"}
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
        accentColor={accentColor}
        dreams={data.dreams}
        gives={data.gives}
        matches={data.matchViews}
        presenceList={data.presenceList}
        totalPeerCount={data.totalPeerCount}
      />
    </WhitelabelScope>
  );
}
