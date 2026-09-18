"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";

import { generatePassword, validatePassword } from "@/lib/auth/password";
import { account } from "@/lib/copy/account";

import { DreamButton, DreamInput } from "./primitives";

/**
 * One field, show/hide, an ink line that fills as they type, and "Make one
 * for me". No confirm field: seeing it is the confirmation. Reset mode
 * changes the heading and one line.
 */
export function SetPasswordForm({
  email,
}: {
  email: string;
}): React.ReactElement {
  const router = useRouter();
  const params = useSearchParams();
  const reset = params.get("mode") === "reset";
  const next = params.get("next");
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [generated, setGenerated] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const typing = useRef<number | null>(null);

  const verdict = useMemo(
    () => (password ? validatePassword(password, email) : null),
    [password, email],
  );

  const caption = !password
    ? account.password.meter.empty
    : generated && verdict?.ok
      ? account.password.meter.generated
      : verdict && !verdict.ok
        ? account.password.meter[verdict.reason]
        : verdict?.ok
          ? account.password.meter[verdict.strength]
          : account.password.meter.empty;

  const fill = !password
    ? 0
    : verdict && !verdict.ok
      ? Math.min(0.45, password.length / 22)
      : verdict?.strength === "strong"
        ? 1
        : verdict?.strength === "good"
          ? 0.8
          : 0.6;

  useEffect(
    () => () => {
      if (typing.current) window.clearInterval(typing.current);
    },
    [],
  );

  function makeOne() {
    const pw = generatePassword();
    setVisible(true);
    setGenerated(true);
    setPassword("");
    let i = 0;
    if (typing.current) window.clearInterval(typing.current);
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      setPassword(pw);
      return;
    }
    typing.current = window.setInterval(() => {
      i += 1;
      setPassword(pw.slice(0, i));
      if (i >= pw.length && typing.current) {
        window.clearInterval(typing.current);
        typing.current = null;
      }
    }, 30);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const v = validatePassword(password, email);
    if (!v.ok) {
      setError(account.password.meter[v.reason]);
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/account/password", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ password, next }),
      });
      const json = (await res.json()) as {
        success: boolean;
        message?: string;
        data?: { destination: string };
      };
      if (!res.ok || !json.success) {
        setError(json.message ?? "Could not save that password. Try again.");
        return;
      }
      router.push(json.data?.destination ?? "/home");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-6" noValidate>
      <div>
        <h1 className="font-display text-[40px] leading-[1.05] tracking-[-0.01em] text-foreground">
          {reset ? account.password.title_reset : account.password.title}
        </h1>
        <p className="mt-4 text-[16px] leading-[1.6] text-text-dim">
          {reset ? account.password.lede_reset : account.password.lede}
        </p>
      </div>

      <div className="flex flex-col gap-2">
        <DreamInput
          label={account.password.label}
          type={visible ? "text" : "password"}
          autoComplete="new-password"
          autoFocus
          value={password}
          onChange={(e) => {
            setGenerated(false);
            setPassword(e.target.value);
          }}
          error={error}
          trailing={
            <button
              type="button"
              className="text-[13px] font-medium text-primary"
              onClick={() => setVisible((v) => !v)}
              aria-pressed={visible}
            >
              {visible ? account.password.hide : account.password.show}
            </button>
          }
        />
        <div className="h-[2px] w-full bg-border" aria-hidden="true">
          <div
            className="h-[2px] transition-[width,background-color] duration-300"
            style={{
              width: `${Math.round(fill * 100)}%`,
              background: verdict?.ok ? "var(--theme)" : "var(--mute)",
            }}
          />
        </div>
        <p className="text-[13px] text-text-dim" aria-live="polite">
          {caption}
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <DreamButton variant="ghost" type="button" onClick={makeOne}>
          {account.password.make}
        </DreamButton>
        <DreamButton type="submit" loading={busy}>
          {account.password.save} <span aria-hidden="true">→</span>
        </DreamButton>
      </div>
    </form>
  );
}
