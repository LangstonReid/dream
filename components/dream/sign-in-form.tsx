"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { account } from "@/lib/copy/account";

import { AccountButton, AccountInput } from "./account-fields";
import { ledeClass, sectionLabel, textLink, titleClass } from "./account-shell";
import { GoogleOption } from "./google-button";

type Stage = "email" | "password";

/**
 * One sign-in for organizers and attendees. Email first. If the account has
 * a password the field slides in beneath; if not, a link is on its way and
 * we go to the check-email screen. Errors are inline, never toasts.
 */
export function SignInForm({
  as = null,
}: {
  /** Which door the person came through, from `?as=` on the page. */
  as?: "organizer" | "attendee" | null;
}): React.ReactElement {
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get("next");
  const errorKey = params.get("error");
  const googleError =
    errorKey && Object.hasOwn(account.google.errors, errorKey)
      ? account.google.errors[errorKey as keyof typeof account.google.errors]
      : null;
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
      {googleError ? (
        <p role="alert" className="text-[14px] font-medium text-danger-fg">
          {googleError}
        </p>
      ) : null}

      <div>
        {as ? (
          <p className={`${sectionLabel} mb-3`}>
            {as === "organizer"
              ? account.signin.eyebrow_organizer
              : account.signin.eyebrow_attendee}
          </p>
        ) : null}
        <h1 className={titleClass}>{account.signin.title}</h1>
        <p className={`mt-4 ${ledeClass}`}>{account.signin.lede}</p>
      </div>

      <AccountInput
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
              className={`${textLink} text-[13px]`}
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
          style={shake ? { animation: "dream-shake 300ms ease" } : undefined}
        >
          <AccountInput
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
              className={textLink}
            >
              {account.signin.forgot}
            </Link>
            <button
              type="button"
              onClick={sendLinkInstead}
              className={textLink}
            >
              {account.signin.use_link}
            </button>
          </div>
        </div>
      ) : null}

      <AccountButton type="submit" loading={busy} className="w-full">
        {stage === "email" ? account.signin.continue : account.signin.signin}
        <span aria-hidden="true">→</span>
      </AccountButton>

      {stage === "email" ? <GoogleOption next={next} /> : null}

      <p className="text-[14px] text-text-dim">
        {account.signin.new_here}{" "}
        <Link href="/join" className={textLink}>
          {account.signin.create}
        </Link>
      </p>
      {as ? (
        <p className="-mt-2 text-[13px] text-text-dim">
          {account.signin.wrong_door}
        </p>
      ) : null}
      <style>{`@keyframes dream-shake{0%,100%{transform:translateX(0)}25%{transform:translateX(-4px)}75%{transform:translateX(4px)}}`}</style>
    </form>
  );
}
