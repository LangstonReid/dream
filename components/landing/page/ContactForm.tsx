"use client";

import { useSearchParams } from "next/navigation";
import { useId, useState } from "react";

import {
  CONTACT_SIZES,
  CONTACT_TOPICS,
  type ContactTopic,
  contact,
} from "@/lib/copy/contact";

const f = contact.form;

const isTopic = (value: string | null): value is ContactTopic =>
  CONTACT_TOPICS.includes(value as ContactTopic);

type State =
  | { kind: "idle" }
  | { kind: "sending" }
  | { kind: "sent"; email: string }
  | { kind: "error"; message: string; field?: string };

/** The contact form. ?topic=sales (or pilot, demo, support) preselects a topic. */
export function ContactForm(): React.ReactElement {
  const params = useSearchParams();
  const initial = params.get("topic");
  // From a plan on the pricing page: ?plan=event&size=151+to+500.
  const sizeParam = params.get("size") ?? "";
  const presetSize = (CONTACT_SIZES as readonly string[]).includes(sizeParam)
    ? sizeParam
    : "";
  const planParam = params.get("plan");
  const presetMessage =
    presetSize && (planParam === "event" || planParam === "community")
      ? f.prefill(planParam, presetSize)
      : "";
  const [topic, setTopic] = useState<ContactTopic>(
    isTopic(initial) ? initial : "sales",
  );
  const [state, setState] = useState<State>({ kind: "idle" });
  const id = useId();

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const body = {
      topic,
      name: String(data.get("name") ?? ""),
      email: String(data.get("email") ?? ""),
      organization: String(data.get("organization") ?? ""),
      role: String(data.get("role") ?? ""),
      size: String(data.get("size") ?? ""),
      message: String(data.get("message") ?? ""),
      website: String(data.get("website") ?? ""),
      page: document.referrer.slice(0, 300),
    };
    setState({ kind: "sending" });
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = (await res.json().catch(() => ({}))) as {
        success?: boolean;
        message?: string;
        field?: string;
      };
      if (res.ok && json.success) {
        setState({ kind: "sent", email: body.email.trim() });
        return;
      }
      setState({
        kind: "error",
        message: json.message ?? contact.errors.failed,
        field: json.field,
      });
    } catch {
      setState({ kind: "error", message: contact.errors.failed });
    }
  };

  if (state.kind === "sent") {
    return (
      <div className="ct-card ct-sent" role="status">
        <h2 className="ct-sent__title">{contact.sent.title}</h2>
        <p className="ct-sent__body">{contact.sent.body(state.email)}</p>
        <button
          type="button"
          className="lp-btn lp-btn--outline"
          onClick={() => setState({ kind: "idle" })}
        >
          {contact.sent.again}
        </button>
      </div>
    );
  }

  const invalid = (field: string) =>
    state.kind === "error" && state.field === field ? true : undefined;

  return (
    <form className="ct-card ct-form" onSubmit={submit} noValidate>
      <fieldset className="ct-topics">
        <legend>{f.topic}</legend>
        <div className="ct-topics__grid">
          {CONTACT_TOPICS.map((t) => (
            <label key={t} data-checked={topic === t}>
              <input
                type="radio"
                name="topic"
                value={t}
                checked={topic === t}
                onChange={() => setTopic(t)}
              />
              <span>{contact.topics[t]}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="ct-row">
        <Field id={`${id}-name`} label={f.name}>
          <input
            id={`${id}-name`}
            name="name"
            autoComplete="name"
            required
            maxLength={120}
            aria-invalid={invalid("name")}
          />
        </Field>
        <Field id={`${id}-email`} label={f.email}>
          <input
            id={`${id}-email`}
            name="email"
            type="email"
            autoComplete="email"
            required
            maxLength={254}
            aria-invalid={invalid("email")}
          />
        </Field>
      </div>
      <div className="ct-row">
        <Field
          id={`${id}-org`}
          label={f.organization}
          hint={f.organizationHint}
        >
          <input
            id={`${id}-org`}
            name="organization"
            autoComplete="organization"
            maxLength={160}
          />
        </Field>
        <Field id={`${id}-role`} label={f.role} hint={f.roleHint}>
          <input
            id={`${id}-role`}
            name="role"
            autoComplete="organization-title"
            maxLength={120}
          />
        </Field>
      </div>
      {topic !== "support" ? (
        <Field id={`${id}-size`} label={f.size} hint={f.sizeHint}>
          <select id={`${id}-size`} name="size" defaultValue={presetSize}>
            <option value="">{f.sizePlaceholder}</option>
            {CONTACT_SIZES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </Field>
      ) : null}
      <Field id={`${id}-message`} label={f.message}>
        <textarea
          id={`${id}-message`}
          name="message"
          defaultValue={presetMessage}
          rows={6}
          required
          maxLength={4000}
          placeholder={
            topic === "support" ? f.supportPlaceholder : f.messagePlaceholder
          }
          aria-invalid={invalid("message")}
        />
      </Field>

      {/* Hidden from people; bots fill it in and are quietly ignored. */}
      <div className="ct-trap" aria-hidden="true">
        <label>
          Website
          <input name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      {state.kind === "error" ? (
        <p className="ct-error" role="alert">
          {state.message}
        </p>
      ) : null}

      <button
        type="submit"
        className="lp-btn lp-btn--primary ct-submit"
        disabled={state.kind === "sending"}
      >
        {state.kind === "sending" ? f.sending : f.submit}
      </button>
    </form>
  );
}

function Field({
  id,
  label,
  hint,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  children: React.ReactNode;
}): React.ReactElement {
  return (
    <div className="ct-field">
      <label htmlFor={id}>
        {label}
        {hint ? <span className="ct-field__hint">{hint}</span> : null}
      </label>
      {children}
    </div>
  );
}
