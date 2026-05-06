"use client";

import { useEffect, useRef, useState } from "react";

interface ExpiredLinkRecoveryProps {
  eventId: string;
  email: string;
}

export function ExpiredLinkRecovery({
  eventId,
  email,
}: ExpiredLinkRecoveryProps) {
  const fired = useRef(false);
  const [status, setStatus] = useState<"sending" | "sent" | "error">("sending");

  useEffect(() => {
    if (fired.current) return;
    fired.current = true;
    fetch(`/api/event/${eventId}/attendee-magic-link`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    })
      .then((r) => r.json())
      .then((json) => {
        setStatus(json?.success ? "sent" : "error");
      })
      .catch(() => setStatus("error"));
  }, [eventId, email]);

  if (status === "sending") {
    return (
      <p className="text-sm text-muted-foreground">
        Sending you a fresh sign-in link…
      </p>
    );
  }

  if (status === "error") {
    return (
      <p className="text-sm text-destructive">
        We couldn&apos;t send a new link. Please try again from the sign-in
        page.
      </p>
    );
  }

  return (
    <p className="text-sm font-medium text-foreground">
      Check your email for a sign-in link.
    </p>
  );
}
