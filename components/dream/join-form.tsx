"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";

import { account } from "@/lib/copy/account";

import { DreamButton, DreamInput } from "./primitives";

/** Self-signup without an invite: first name and email, then a link. */
export function JoinForm(): React.ReactElement {
  const router = useRouter();
  const params = useSearchParams();
  const [firstName, setFirstName] = useState("");
  const [email, setEmail] = useState(params.get("email") ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!firstName.trim()) {
      setError("Tell us your first name.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Enter a valid email address.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/account/join", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          firstName: firstName.trim(),
        }),
      });
      const json = (await res.json()) as { success: boolean; message?: string };
      if (!res.ok || !json.success) {
        setError(json.message ?? "Something went wrong. Try again.");
        return;
      }
      const q = new URLSearchParams({
        email: email.trim(),
        variant: "standard",
      });
      router.push(`/sign-in/check-email?${q}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-6" noValidate>
      <div>
        <h1 className="font-display text-[40px] leading-[1.05] tracking-[-0.01em] text-foreground">
          {account.join.title}
        </h1>
        <p className="mt-4 text-[16px] leading-[1.6] text-text-dim">
          {account.join.lede}
        </p>
      </div>
      <DreamInput
        label={account.join.first_name}
        autoComplete="given-name"
        autoFocus
        value={firstName}
        onChange={(e) => setFirstName(e.target.value)}
      />
      <DreamInput
        label={account.signin.email_label}
        type="email"
        autoComplete="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        error={error}
      />
      <DreamButton type="submit" loading={busy} className="self-start">
        {account.join.cta} <span aria-hidden="true">→</span>
      </DreamButton>
      <p className="text-[14px] text-text-dim">
        {account.join.have_account}{" "}
        <Link
          href="/sign-in"
          className="text-primary no-underline hover:underline"
        >
          {account.join.signin}
        </Link>
      </p>
    </form>
  );
}
