"use client";

/**
 * A person with a Dream account opens an invite to another event (brief 5.2).
 *
 *   WelcomeBack   still in the organizer's colours: "Welcome back, Maya."
 *                 A password if they have one, otherwise a link. A quiet way
 *                 out for someone who is not that person.
 *   BringThese    everything they have written, checked by default, plus an
 *                 "Add one for this event" per side; then a short confirm.
 *                 Two steps, under a minute.
 */

import { useEffect, useState } from "react";

import { account, fill } from "@/lib/copy/account";
import { returning as copy } from "@/lib/copy/returning";

export interface ReturningInfo {
  firstName: string;
  email: string;
  hasPassword: boolean;
}

export interface BroughtEntry {
  kind: "dream" | "give";
  text: string;
  category: string;
}

const field =
  "block w-full rounded-sm border border-border-strong bg-surface px-4 py-3 text-[16px] text-foreground outline-none focus:border-primary";
const primary =
  "acc-press inline-flex min-h-12 items-center justify-center gap-2 rounded-sm bg-primary px-7 text-[16px] font-bold text-primary-foreground transition hover:opacity-90 disabled:opacity-50";
const link =
  "rounded-sm font-semibold text-primary underline-offset-4 hover:underline";

export function WelcomeBack({
  info,
  eventName,
  resumeHref,
  onSignedIn,
  onNotYou,
}: {
  info: ReturningInfo;
  eventName: string;
  /** Where the emailed link brings them back to: this invite, signed in. */
  resumeHref: string;
  onSignedIn: () => void;
  onNotYou: () => void;
}) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [shake, setShake] = useState(0);
  const [sent, setSent] = useState(false);
  const [showNotYou, setShowNotYou] = useState(false);

  async function emailLink() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/account/link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: info.email,
          purpose: "signin",
          next: resumeHref,
        }),
      });
      const json = (await res.json()) as { success: boolean; message?: string };
      if (!json.success) {
        setError(json.message ?? copy.back.sent_failed);
        return;
      }
      setSent(true);
    } catch {
      setError(copy.back.sent_failed);
    } finally {
      setBusy(false);
    }
  }

  async function signIn() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/account/signin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: info.email, password }),
      });
      const json = (await res.json()) as { success: boolean; message?: string };
      if (!json.success) {
        setError(json.message ?? account.signin.wrong_password);
        setShake((n) => n + 1);
        return;
      }
      onSignedIn();
    } catch {
      setError(account.signin.wrong_password);
    } finally {
      setBusy(false);
    }
  }

  if (sent) {
    return (
      <div className="mx-auto max-w-[460px] py-6">
        <h1 className="mb-3 font-heading text-[clamp(2.2rem,4.4vw,3rem)] leading-[1.05] tracking-tight text-heading">
          {copy.back.sent_title}
        </h1>
        <p className="mb-6 text-[17px] leading-[1.6] text-text-dim">
          {fill(copy.back.sent_body, { email: info.email })}
        </p>
        <button
          type="button"
          disabled={busy}
          onClick={() => void emailLink()}
          className={link}
        >
          {copy.back.sent_resend}
        </button>
        <p
          role="alert"
          className="min-h-6 pt-2 text-[13px] font-medium text-danger-fg"
        >
          {error}
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[460px] py-6">
      <h1 className="mb-3 font-heading text-[clamp(2.2rem,4.4vw,3rem)] leading-[1.05] tracking-tight text-heading">
        {fill(copy.back.title, { first_name: info.firstName })}
      </h1>
      <p className="mb-8 text-[17px] leading-[1.6] text-text-dim">
        {fill(copy.back.body, { event: eventName })}
      </p>

      {info.hasPassword ? (
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            if (!busy) void signIn();
          }}
        >
          <input
            type="email"
            autoComplete="username"
            value={info.email}
            readOnly
            hidden
          />
          <label
            htmlFor="back-password"
            className="mb-2 block text-[13px] font-semibold"
          >
            {account.signin.password_label}
          </label>
          <input
            key={shake}
            id="back-password"
            type="password"
            autoComplete="current-password"
            // biome-ignore lint/a11y/noAutofocus: the one field on the screen.
            autoFocus
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              setError(null);
            }}
            className={`${field} ${shake && error ? "acc-shake" : ""}`}
          />
          <p
            role="alert"
            className="min-h-6 pt-2 text-[13px] font-medium text-danger-fg"
          >
            {error}
          </p>
          <button
            type="submit"
            disabled={busy}
            className={`${primary} mt-1 w-full`}
          >
            {account.signin.signin} <span aria-hidden="true">→</span>
          </button>
          <p className="mt-4 text-[14px]">
            <button
              type="button"
              onClick={() => void emailLink()}
              className={link}
            >
              {account.signin.use_link}
            </button>
          </p>
        </form>
      ) : (
        <div>
          <button
            type="button"
            disabled={busy}
            onClick={() => void emailLink()}
            className={`${primary} w-full`}
          >
            {copy.back.link} <span aria-hidden="true">→</span>
          </button>
          <p
            role="alert"
            className="min-h-6 pt-2 text-[13px] font-medium text-danger-fg"
          >
            {error}
          </p>
        </div>
      )}

      <div className="mt-10 border-t border-border pt-5 text-[14px] text-text-dim">
        {showNotYou ? (
          <div>
            <p className="mb-3">
              {fill(copy.back.not_you_warning, { email: info.email })}
            </p>
            <button type="button" onClick={onNotYou} className={link}>
              {copy.back.join_cta} <span aria-hidden="true">→</span>
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setShowNotYou(true)}
            className={link}
          >
            {fill(copy.back.not_you, { first_name: info.firstName })}
          </button>
        )}
      </div>
    </div>
  );
}

interface Existing {
  id: string;
  kind: "dream" | "give";
  text: string;
  category: string | null;
  eventName: string | null;
}

export function BringThese({
  eventName,
  step,
  onStep,
  onFinish,
  busy,
  error,
}: {
  eventName: string;
  step: 1 | 2;
  onStep: (step: 1 | 2) => void;
  onFinish: (
    entries: BroughtEntry[],
    counts: { dreams: number; gives: number; added: number },
  ) => void;
  busy: boolean;
  error: string | null;
}) {
  const [existing, setExisting] = useState<Existing[] | null>(null);
  const [checked, setChecked] = useState<Set<string>>(new Set());
  const [added, setAdded] = useState<BroughtEntry[]>([]);
  const [adding, setAdding] = useState<"dream" | "give" | null>(null);
  const [draft, setDraft] = useState("");
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    let alive = true;
    fetch("/api/account/entries", { cache: "no-store" })
      .then((r) => r.json())
      .then(
        (json: {
          success: boolean;
          data: { firstName: string; entries: Existing[] } | null;
        }) => {
          if (!alive) return;
          if (!json.success || !json.data) {
            setLoadError(true);
            return;
          }
          setExisting(json.data.entries);
          setChecked(new Set(json.data.entries.map((e) => e.id)));
        },
      )
      .catch(() => alive && setLoadError(true));
    return () => {
      alive = false;
    };
  }, []);

  const chosen: BroughtEntry[] = [
    ...(existing ?? [])
      .filter((e) => checked.has(e.id))
      .map((e) => ({ kind: e.kind, text: e.text, category: e.category ?? "" })),
    ...added,
  ];

  if (loadError) {
    return (
      <p className="py-10 text-center text-[15px] text-text-dim">
        {copy.bring.load_failed}
      </p>
    );
  }
  if (!existing) {
    return (
      <div className="flex justify-center py-16" aria-busy="true">
        <span className="size-2 rounded-full bg-primary home-breathe" />
      </div>
    );
  }

  if (step === 2) {
    const d = chosen.filter((e) => e.kind === "dream").length;
    const g = chosen.length - d;
    return (
      <div className="mx-auto max-w-[560px] py-6">
        <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.18em] text-primary">
          {fill(copy.bring.step, { n: 2, total: 2 })}
        </p>
        <h1 className="mb-3 font-heading text-[clamp(2rem,4vw,2.6rem)] leading-[1.1] tracking-tight text-heading">
          {fill(copy.bring.ready, { event: eventName })}
        </h1>
        <p className="mb-6 text-[16px] leading-[1.6] text-text-dim">
          {fill(copy.bring.summary, {
            dreams: fill(
              d === 1
                ? copy.bring.summary_dreams_one
                : copy.bring.summary_dreams_many,
              { n: d },
            ),
            gives: fill(
              g === 1
                ? copy.bring.summary_gives_one
                : copy.bring.summary_gives_many,
              { n: g },
            ),
          })}
        </p>
        <ul className="mb-8 space-y-2">
          {chosen.map((e, i) => (
            <li
              key={`${e.kind}-${i}`}
              className="flex items-start gap-3 border border-border bg-surface p-3 text-[14px] leading-[1.55]"
            >
              <span
                aria-hidden="true"
                className="mt-1.5 size-2 shrink-0 rounded-full"
                style={{
                  backgroundColor:
                    e.kind === "dream"
                      ? "var(--role-catcher-fg)"
                      : "var(--role-maker-fg)",
                }}
              />
              {e.text}
            </li>
          ))}
        </ul>
        <p
          role="alert"
          className="min-h-6 text-[13px] font-medium text-danger-fg"
        >
          {error}
        </p>
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => onStep(1)}
            className="rounded-sm px-2 py-2 text-[15px] font-semibold text-text-dim hover:text-foreground"
          >
            <span aria-hidden="true">←</span> {copy.bring.back}
          </button>
          <button
            type="button"
            disabled={busy || d === 0 || g === 0}
            onClick={() =>
              onFinish(chosen, {
                dreams: (existing ?? []).filter(
                  (e) => e.kind === "dream" && checked.has(e.id),
                ).length,
                gives: (existing ?? []).filter(
                  (e) => e.kind === "give" && checked.has(e.id),
                ).length,
                added: added.length,
              })
            }
            className={primary}
          >
            {copy.bring.finish} <span aria-hidden="true">→</span>
          </button>
        </div>
      </div>
    );
  }

  const side = (kind: "dream" | "give") => (
    <section aria-labelledby={`bring-${kind}`}>
      <h2
        id={`bring-${kind}`}
        className="mb-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-text-faint"
      >
        {kind === "dream" ? copy.bring.dreams : copy.bring.gives}
      </h2>
      <ul className="space-y-2">
        {existing
          .filter((e) => e.kind === kind)
          .map((e) => {
            const on = checked.has(e.id);
            return (
              <li key={e.id}>
                <label
                  className={`flex cursor-pointer items-start gap-3 border p-3 transition-colors ${on ? "border-primary bg-primary/[0.04]" : "border-border bg-surface opacity-70"}`}
                >
                  <input
                    type="checkbox"
                    checked={on}
                    onChange={() =>
                      setChecked((prev) => {
                        const next = new Set(prev);
                        if (next.has(e.id)) next.delete(e.id);
                        else next.add(e.id);
                        return next;
                      })
                    }
                    className="mt-1 size-4 shrink-0 accent-[var(--primary)]"
                  />
                  <span className="min-w-0">
                    <span className="block text-[14px] leading-[1.55] text-foreground">
                      {e.text}
                    </span>
                    {e.eventName && (
                      <span className="mt-1 block text-[10px] font-semibold uppercase tracking-[0.1em] text-text-faint">
                        {e.eventName}
                      </span>
                    )}
                  </span>
                </label>
              </li>
            );
          })}
        {added
          .filter((e) => e.kind === kind)
          .map((e) => (
            <li
              key={`added-${kind}-${e.text}`}
              className="flex items-start gap-3 border border-primary bg-primary/[0.04] p-3 text-[14px] leading-[1.55] motion-safe:animate-[home-rise_240ms_ease-out_both]"
            >
              <span aria-hidden="true" className="mt-1 text-primary">
                +
              </span>
              {e.text}
            </li>
          ))}
      </ul>
      {adding === kind ? (
        <form
          className="mt-2"
          onSubmit={(ev) => {
            ev.preventDefault();
            if (!draft.trim()) return;
            setAdded((a) => [...a, { kind, text: draft.trim(), category: "" }]);
            setDraft("");
            setAdding(null);
          }}
        >
          <textarea
            // biome-ignore lint/a11y/noAutofocus: opened on purpose by the person.
            autoFocus
            rows={2}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            aria-label={copy.bring.add}
            placeholder={
              kind === "dream"
                ? copy.bring.dream_placeholder
                : copy.bring.give_placeholder
            }
            className={`${field} text-[14px]`}
          />
          <div className="mt-2 flex gap-2">
            <button
              type="submit"
              className="acc-press rounded-sm bg-primary px-4 py-2 text-[13px] font-bold text-primary-foreground"
            >
              {copy.bring.add_cta}
            </button>
            <button
              type="button"
              onClick={() => setAdding(null)}
              className="rounded-sm px-3 py-2 text-[13px] font-semibold text-text-dim"
            >
              {copy.bring.cancel}
            </button>
          </div>
        </form>
      ) : (
        <button
          type="button"
          onClick={() => {
            setAdding(kind);
            setDraft("");
          }}
          className={`${link} mt-3 text-[14px]`}
        >
          + {copy.bring.add}
        </button>
      )}
    </section>
  );

  return (
    <div className="mx-auto max-w-[720px] py-6">
      <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.18em] text-primary">
        {fill(copy.bring.step, { n: 1, total: 2 })}
      </p>
      <h1 className="mb-3 font-heading text-[clamp(2rem,4vw,2.6rem)] leading-[1.1] tracking-tight text-heading">
        {fill(copy.bring.title, { event: eventName })}
      </h1>
      <p className="mb-8 text-[16px] leading-[1.6] text-text-dim">
        {copy.bring.body}
      </p>
      <div className="grid gap-8 md:grid-cols-2">
        {side("dream")}
        {side("give")}
      </div>
      <div className="mt-10 flex justify-end">
        <button
          type="button"
          disabled={chosen.length === 0}
          onClick={() => onStep(2)}
          className={primary}
        >
          {copy.bring.continue} <span aria-hidden="true">→</span>
        </button>
      </div>
    </div>
  );
}
