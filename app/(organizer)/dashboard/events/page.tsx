import { cookies } from "next/headers";
import Link from "next/link";
import { Button } from "@/components/atoms/button";
import { EventsTable } from "@/components/organisms/events-table/events-table";
import { createClient } from "@/lib/supabase/server";
import { eventsService } from "@/services/supabase";

export default async function EventsPage(): Promise<React.ReactElement> {
  const cookieStore = cookies();
  const supabase = createClient(cookieStore);

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return (
      <div className="p-10 text-center">
        <p>Please sign in to view your events.</p>
      </div>
    );
  }

  const { data: events, error } = await eventsService.getEventsByOrganizer(
    supabase,
    user.id
  );

  if (error) {
    return (
      <div className="p-10 text-center">
        <p className="text-red-500">Error loading events: {error}</p>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground mb-1">
            Events
          </h1>
          <p className="text-muted-foreground">
            Manage your upcoming and past events.
          </p>
        </div>
        <Link href="/dashboard/events/new">
          <Button variant="primary">Create Event</Button>
        </Link>
      </div>

      <div className="bg-[#141414] border border-border rounded-xl overflow-hidden">
        <EventsTable events={events || []} />
      </div>
    </div>
  );
}
