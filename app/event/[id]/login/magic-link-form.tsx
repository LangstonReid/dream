"use client";

import Link from "next/link";
import { useState } from "react";

import { Button } from "@/components/atoms/button/button";

interface MagicLinkFormProps {
  eventId: string;
  eventName: string;
}

type Status = "idle" | "submitting" | "sent" | "not_found" | "error";

export function MagicLinkForm({ eventId, eventName }: MagicLinkFormProps) {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim()) return;

    setStatus("submitting");
    setErrorMessage(null);

    try {
      const res = await fetch(`/api/event/${eventId}/attendee-magic-link`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });
      const json = await res.json();

      if (!json.success) {
        setStatus("error");
        setErrorMessage(
          json.message ?? "Something went wrong. Please try again.",
        );
        return;
      }

      // API returns { found: true | false }
      if (json.data?.found === false) {
        setStatus("not_found");
        return;
      }

      setStatus("sent");
    } catch {
      setStatus("error");
      setErrorMessage("Something went wrong. Please try again.");
    }
  }

  if (status === "sent") {
    return (
      <div className="text-center space-y-3 py-2">
        <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center mx-auto">
          <span className="text-primary text-xl">✓</span>
        </div>
        <p className="text-sm font-medium text-foreground">
          Check your email for a sign-in link.
        </p>
        <p className="text-xs text-muted-foreground">
          The link is valid for 15 minutes.
        </p>
      </div>
    );
  }

  if (status === "not_found") {
    return (
      <div className="text-center space-y-4 py-2">
        <p className="text-sm text-foreground">
          We couldn&apos;t find that email at this event.
        </p>
        <p className="text-sm text-muted-foreground">
          Looking to join{" "}
          <span className="font-medium text-foreground">{eventName}</span>?
        </p>
        <Link
          href={`/event/${eventId}/join`}
          className="inline-block text-sm font-medium text-primary hover:underline"
        >
          Join the event →
        </Link>
        <p className="pt-2">
          <button
            type="button"
            onClick={() => {
              setStatus("idle");
              setEmail("");
            }}
            className="text-xs text-muted-foreground hover:text-foreground transition-colors"
          >
            Try a different email
          </button>
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-1.5">
        <label
          htmlFor="login-email"
          className="text-sm font-medium text-foreground"
        >
          Email
        </label>
        <input
          id="login-email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
          className="w-full px-4 py-2.5 text-sm bg-surface-2 border border-border rounded-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
        />
      </div>

      {errorMessage && (
        <p className="text-sm text-destructive">{errorMessage}</p>
      )}

      <Button
        type="submit"
        variant="primary"
        size="lg"
        className="w-full"
        disabled={status === "submitting" || !email.trim()}
      >
        {status === "submitting" ? "Sending…" : "Email me a sign-in link"}
      </Button>
    </form>
  );
}
