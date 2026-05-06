"use client";

import { useEffect, useRef } from "react";

interface DeclineTriggerProps {
  matchId: string;
  token: string;
}

export function DeclineTrigger({ matchId, token }: DeclineTriggerProps) {
  const fired = useRef(false);

  useEffect(() => {
    if (fired.current) return;
    fired.current = true;
    fetch(`/api/matches/${matchId}/outcome`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, action: "declined" }),
    }).catch(() => {
      // Silent — the user has already been thanked. Logging happens server-side.
    });
  }, [matchId, token]);

  return null;
}
