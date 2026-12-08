"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";

import { account } from "@/lib/copy/account";

import { AccountButton, AccountInput } from "./account-fields";

/** Email field plus one button. Sends a sign-in or reset link. */
export function EmailLinkForm({
  purpose,
  cta,
}: {
  purpose: "signin" | "reset";
  cta: string;
}): React.ReactElement {
  const params = useSearchParams();
  const router = useRouter();
  const [email, setEmail] = useState(params.get("email") ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Enter a valid email address.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/account/link", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: email.trim(), purpose }),
      });
      const json = (await res.json()) as { success: boolean; message?: string };
      if (!res.ok || !json.success) {
        setError(json.message ?? account.check.resend_exhausted);
        return;
      }
      const q = new URLSearchParams({
        email: email.trim(),
        variant: "standard",
        purpose,
      });
      router.push(`/sign-in/check-email?${q}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-5" noValidate>
      <AccountInput
        label={account.signin.email_label}
        type="email"
        autoComplete="email"
        autoFocus
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        error={error}
      />
      <AccountButton type="submit" loading={busy} className="w-full">
        {cta} <span aria-hidden="true">→</span>
      </AccountButton>
    </form>
  );
}
