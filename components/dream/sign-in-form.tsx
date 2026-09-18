"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { account } from "@/lib/copy/account";

import { DreamButton, DreamInput } from "./primitives";

type Stage = "email" | "password";

/**
 * One sign-in for organizers and attendees. Email first. If the account has
 * a password the field slides in beneath; if not, a link is on its way and
 * we go to the check-email screen. Errors are inline, never toasts.
 */
export function SignInForm(): React.ReactElement {
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get("next");
  const [email, setEmail] = useState(params.get("email") ?? "");
  const [password, setPassword] = useState("");
  const [stage, setStage] = useState<Stage>("email");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [shake, setShake] = useState(false);
  const passwordRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (stage === "password") passwordRef.current?.focus();
  }, [stage]);

  async function submitEmail(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Enter a valid email address.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/account/check", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: email.trim(), next }),
      });
      const json = (await res.json()) as {
        success: boolean;
        message?: string;
        data?: { mode: "password" | "link" };
      };
      if (!res.ok || !json.success) {
        setError(json.message ?? account.signin.rate_limited);
        return;
      }
      if (json.data?.mode === "password") {
        setStage("password");
      } else {
        const q = new URLSearchParams({
          email: email.trim(),
          variant: "first",
        });
        router.push(`/sign-in/check-email?${q}`);
      }
    } catch {
      setError("Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function submitPassword(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/account/signin", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password, next }),
      });
      const json = (await res.json()) as {
        success: boolean;
        message?: string;
        data?: { destination: string };
      };
      if (!res.ok || !json.success) {
        setError(json.message ?? account.signin.wrong_password);
        setShake(true);
        window.setTimeout(() => setShake(false), 300);
        return;
      }
      router.push(json.data?.destination ?? "/home");
    } catch {
      setError("Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function sendLinkInstead() {
    setBusy(true);
    try {
      await fetch("/api/account/link", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: email.trim(), purpose: "signin", next }),
      });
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
    <form
      onSubmit={stage === "email" ? submitEmail : submitPassword}
      className="flex flex-col gap-6"
      noValidate
    >
      <div>
        <h1 className="font-display text-[44px] leading-[1] tracking-[-0.01em] text-foreground">
          {account.signin.title}
        </h1>
        <p className="mt-4 text-[16px] text-text-dim">{account.signin.lede}</p>
      </div>

      <DreamInput
        label={account.signin.email_label}
        type="email"
        name="email"
        autoComplete="email"
        autoFocus
        value={email}
        readOnly={stage === "password"}
        onChange={(e) => setEmail(e.target.value)}
        error={stage === "email" ? error : null}
        trailing={
          stage === "password" ? (
            <button
              type="button"
              className="text-[13px] font-medium text-primary"
              onClick={() => {
                setStage("email");
                setPassword("");
                setError(null);
              }}
            >
              {account.signin.edit_email}
            </button>
          ) : null
        }
      />

      {stage === "password" ? (
        <div
          className="dream-rise"
          style={shake ? { animation: "dream-shake 300ms ease" } : undefined}
        >
          <DreamInput
            ref={passwordRef}
            label={account.signin.password_label}
            type="password"
            name="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            error={error}
          />
          <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-[13px]">
            <Link
              href={`/sign-in/forgot?email=${encodeURIComponent(email)}`}
              className="text-primary no-underline hover:underline"
            >
              {account.signin.forgot}
            </Link>
            <button
              type="button"
              onClick={sendLinkInstead}
              className="text-primary hover:underline"
            >
              {account.signin.use_link}
            </button>
          </div>
        </div>
      ) : null}

      <DreamButton type="submit" loading={busy} className="self-start">
        {stage === "email" ? account.signin.continue : account.signin.signin}
        <span aria-hidden="true">→</span>
      </DreamButton>

      <p className="text-[14px] text-text-dim">
        {account.signin.new_here}{" "}
        <Link
          href="/join"
          className="text-primary no-underline hover:underline"
        >
          {account.signin.create}
        </Link>
      </p>
      <style>{`@keyframes dream-shake{0%,100%{transform:translateX(0)}25%{transform:translateX(-4px)}75%{transform:translateX(4px)}}`}</style>
    </form>
  );
}
