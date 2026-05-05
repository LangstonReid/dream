"use client";

import { useParams, useRouter } from "next/navigation";

import { EventPaymentScreen } from "@/components/organisms/event-payment-screen/event-payment-screen";
import { useEvent } from "@/lib/hooks/use-events";

export default function EventPaymentPage(): React.ReactElement {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { data: event, isLoading, isError } = useEvent(id);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-24">
        <span className="text-muted-foreground text-sm animate-pulse">
          Loading…
        </span>
      </div>
    );
  }

  if (isError || !event) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-4">
        <p className="text-destructive text-sm">Event not found.</p>
        <button
          type="button"
          onClick={() => router.push("/dashboard")}
          className="text-sm text-primary hover:underline"
        >
          Back to Dashboard
        </button>
      </div>
    );
  }

  return (
    <div className="py-4">
      <EventPaymentScreen event={event} />
    </div>
  );
}
