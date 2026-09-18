"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

import { account, fill } from "@/lib/copy/account";
import { createClient } from "@/lib/supabase/client";

import { Envelope } from "./envelope";
import { DreamButton } from "./primitives";

const RESEND_WAITS = [30, 60, 120];

/**
 * "We sent a link." Three variants of one screen: first (no password yet),
 * standard (link requested), public_join (in the organizer's flow). Polls
 * the session every 3 seconds for 5 minutes and moves on when the link is
 * opened in this browser.
 */
export function CheckEmail(): React.ReactElement {
  const params = useSearchParams();
  const router = useRouter();
  const email = params.get("email") ?? "";
  const variant = params.get("variant") ?? "standard";
  const purpose = params.get("purpose") === "reset" ? "reset" : "signin";
  const [attempt, setAttempt] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(RESEND_WAITS[0] ?? 30);
  const [sending, setSending] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const t = window.setTimeout(() => setSecondsLeft((s) => s - 1), 1000);
    return () => window.clearTimeout(t);
  }, [secondsLeft]);

  useEffect(() => {
    const started = Date.now();
    const supabase = createClient();
    const id = window.setInterval(async () => {
      if (Date.now() - started > 5 * 60_000) {
        window.clearInterval(id);
        return;
      }
      const { data } = await supabase.auth.getSession();
      if (data.session) {
        window.clearInterval(id);
        router.push("/api/account/destination");
      }
    }, 3000);
    return () => window.clearInterval(id);
  }, [router]);

  async function resend() {
    if (attempt >= RESEND_WAITS.length) return;
    setSending(true);
    try {
      await fetch("/api/account/link", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, purpose }),
      });
      const nextAttempt = attempt + 1;
      setAttempt(nextAttempt);
      setSecondsLeft(RESEND_WAITS[nextAttempt] ?? 0);
      setNote(null);
    } finally {
      setSending(false);
    }
  }

  const exhausted = attempt >= RESEND_WAITS.length;
  const mm = String(Math.floor(secondsLeft / 60)).padStart(1, "0");
  const ss = String(secondsLeft % 60).padStart(2, "0");
  const domain = email.split("@")[1]?.toLowerCase() ?? "";
  const gmail = /gmail\.com|googlemail\.com/.test(domain);
  const outlook = /outlook\.|hotmail\.|live\.|msn\./.test(domain);

  const title =
    variant === "first" ? account.check.first_title : account.check.title;
  const body =
    variant === "first"
      ? fill(account.check.first_body, { email })
      : variant === "public_join"
        ? fill(account.check.public_join, { email })
        : fill(account.check.body, { email });

  return (
    <div className="flex flex-col gap-6">
      <Envelope />
      <div>
        <h1 className="font-display text-[40px] leading-[1.05] tracking-[-0.01em] text-foreground">
          {title}
        </h1>
        <p className="mt-4 text-[16px] leading-[1.6] text-text-dim">{body}</p>
      </div>

      {gmail || outlook ? (
        <div className="flex gap-3">
          {gmail ? (
            <DreamButton
              variant="ghost"
              type="button"
              onClick={() => window.open("https://mail.google.com", "_blank")}
            >
              {account.check.open_gmail}
            </DreamButton>
          ) : null}
          {outlook ? (
            <DreamButton
              variant="ghost"
              type="button"
              onClick={() => window.open("https://outlook.live.com", "_blank")}
            >
              {account.check.open_outlook}
            </DreamButton>
          ) : null}
        </div>
      ) : null}

      <div className="flex flex-col gap-2 text-[14px] text-text-dim">
        {exhausted ? (
          <p>{account.check.resend_exhausted}</p>
        ) : secondsLeft > 0 ? (
          <p>{fill(account.check.resend_in, { time: `${mm}:${ss}` })}</p>
        ) : (
          <DreamButton
            variant="quiet"
            type="button"
            onClick={resend}
            loading={sending}
            className="self-start"
          >
            {account.check.resend}
          </DreamButton>
        )}
        <p>
          {account.check.wrong_email}{" "}
          <Link
            href={`/sign-in?email=${encodeURIComponent(email)}`}
            className="text-primary no-underline hover:underline"
          >
            {account.check.use_different}
          </Link>
        </p>
        {note ? <p>{note}</p> : null}
      </div>
    </div>
  );
}
