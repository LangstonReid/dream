"use client";

/**
 * "Continue with Google". Sends the browser to Google, which returns to
 * `/auth/callback?provider=google` with a code for the server to exchange.
 * `next` is where to land afterwards; the callback accepts same-origin paths
 * only.
 */

import { useState } from "react";

import { account } from "@/lib/copy/account";
import { createClient } from "@/lib/supabase/client";

const DEFAULT_CLASS =
  "acc-press inline-flex min-h-12 w-full items-center justify-center gap-3 rounded-sm border border-border-strong bg-transparent px-6 text-[15px] font-semibold text-foreground transition hover:border-primary hover:text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-50";

/** Google's own brand colours, which are not ours to retheme. */
export function GoogleMark(): React.ReactElement {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 48 48"
      aria-hidden="true"
      className="shrink-0"
    >
      <path
        fill="#EA4335"
        d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.5 17.7 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.5 5.8c4.4-4.1 7.1-10.1 7.1-17.5z"
      />
      <path
        fill="#FBBC05"
        d="M10.5 28.7a14.5 14.5 0 0 1 0-9.4l-7.9-6.1a24 24 0 0 0 0 21.6l7.9-6.1z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.5-5.8c-2.1 1.4-4.9 2.3-8.4 2.3-6.3 0-11.6-4-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z"
      />
    </svg>
  );
}

export function GoogleButton({
  next,
  className = DEFAULT_CLASS,
}: {
  next?: string | null;
  className?: string;
}): React.ReactElement {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function start() {
    setBusy(true);
    setError(null);
    const params = new URLSearchParams({ provider: "google" });
    if (next) params.set("next", next);
    const { error: startError } = await createClient().auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/auth/callback?${params}`,
        // Let the person pick the account instead of silently using whichever
        // Google session the browser already has.
        queryParams: { prompt: "select_account" },
      },
    });
    // On success the browser is already leaving for Google.
    if (startError) {
      setError(account.google.start_failed);
      setBusy(false);
    }
  }

  return (
    <div>
      <button
        type="button"
        onClick={() => void start()}
        disabled={busy}
        className={className}
      >
        <GoogleMark />
        {account.google.continue}
      </button>
      {error ? (
        <p role="alert" className="mt-2 text-[13px] font-medium text-danger-fg">
          {error}
        </p>
      ) : null}
    </div>
  );
}

/** The button under a rule with "or", for forms whose main path is email. */
export function GoogleOption({
  next,
}: {
  next?: string | null;
}): React.ReactElement {
  return (
    <div className="flex flex-col gap-4">
      <p
        className="flex items-center gap-3 text-[12px] font-semibold uppercase tracking-[0.14em] text-text-faint before:h-px before:flex-1 before:bg-border after:h-px after:flex-1 after:bg-border"
        aria-hidden="true"
      >
        {account.google.or}
      </p>
      <GoogleButton next={next} />
    </div>
  );
}
