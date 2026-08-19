"use client";

import {
  AlertCircle,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Mail,
} from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";

import type { ApiResponse } from "@/types";

interface GeneratedEmailPanelProps {
  eventId: string;
  matchId: string;
  token: string;
  compact?: boolean;
}

interface EmailPayload {
  subject: string;
  body: string;
}

// ─── Network helpers ─────────────────────────────────────────────────────────

async function fetchCached(
  eventId: string,
  matchId: string,
  token: string,
): Promise<EmailPayload | null> {
  try {
    const res = await fetch(
      `/api/event/${eventId}/matches/${matchId}/generate-email?token=${encodeURIComponent(token)}`,
    );
    const json = (await res.json()) as ApiResponse<{
      subject: string | null;
      body: string | null;
    }>;
    if (!json.success || !json.data) return null;
    if (json.data.subject && json.data.body) {
      return { subject: json.data.subject, body: json.data.body };
    }
    return null;
  } catch {
    return null;
  }
}

async function generate(
  eventId: string,
  matchId: string,
  token: string,
): Promise<{ data: EmailPayload | null; message?: string }> {
  try {
    const res = await fetch(
      `/api/event/${eventId}/matches/${matchId}/generate-email`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      },
    );
    const json = (await res.json()) as ApiResponse<EmailPayload>;
    if (!json.success || !json.data) {
      return { data: null, message: json.message };
    }
    return { data: json.data };
  } catch {
    return {
      data: null,
      message:
        "Email could not be generated — this match is missing submission data",
    };
  }
}

// ─── Copy helpers ────────────────────────────────────────────────────────────

async function writeToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

// ─── Component ───────────────────────────────────────────────────────────────

/**
 * "Generate Email" panel — spec I.
 *
 * State machine:
 *   - Initial: probes GET to see if an email is already persisted.
 *   - No email + no generation attempted → renders the "Generate Email" CTA.
 *   - Generation in-flight → inline loading on the CTA only, rest of card
 *     stays fully interactive (spec I7).
 *   - Persisted email found on mount → collapsed toggle by default (spec I6).
 *     User-triggered expand/collapse is local to this session.
 *   - Just generated in this session → expanded by default until the user
 *     manually collapses it.
 */
export function GeneratedEmailPanel({
  eventId,
  matchId,
  token,
  compact = false,
}: GeneratedEmailPanelProps): React.ReactElement {
  // ── Core state ─────────────────────────────────────────────────────────────
  const [loadingCache, setLoadingCache] = useState(true);
  const [email, setEmail] = useState<EmailPayload | null>(null);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Editable local copies — spec I5. Never written back to the server.
  const [editSubject, setEditSubject] = useState("");
  const [editBody, setEditBody] = useState("");

  // Expand / collapse (spec I6). We default to collapsed IFF the email was
  // already persisted when the card mounted — meaning the user generated it
  // in a prior session. A generation in THIS session defaults to expanded.
  const [expanded, setExpanded] = useState(false);
  const existedOnMountRef = useRef(false);

  // Transient "Copied!" flash states.
  const [subjectCopied, setSubjectCopied] = useState(false);
  const [bodyCopied, setBodyCopied] = useState(false);

  const subjectId = useId();
  const bodyId = useId();

  // ── Probe for an already-persisted email ───────────────────────────────────
  useEffect(() => {
    let cancelled = false;
    setLoadingCache(true);
    fetchCached(eventId, matchId, token).then((cached) => {
      if (cancelled) return;
      if (cached) {
        existedOnMountRef.current = true;
        setEmail(cached);
        setEditSubject(cached.subject);
        setEditBody(cached.body);
        // Pre-existing emails default to collapsed (spec I6).
        setExpanded(false);
      }
      setLoadingCache(false);
    });
    return () => {
      cancelled = true;
    };
  }, [eventId, matchId, token]);

  // ── Generate ───────────────────────────────────────────────────────────────
  async function handleGenerate() {
    if (generating || email) return;
    setGenerating(true);
    setError(null);
    const { data, message } = await generate(eventId, matchId, token);
    setGenerating(false);
    if (!data) {
      setError(
        message ??
          "Email could not be generated — this match is missing submission data",
      );
      return;
    }
    existedOnMountRef.current = false;
    setEmail(data);
    setEditSubject(data.subject);
    setEditBody(data.body);
    // Fresh generations expand automatically and stay open for this session
    // unless the user chooses to collapse (spec I6).
    setExpanded(true);
  }

  // ── Copy handlers ──────────────────────────────────────────────────────────
  async function handleCopySubject() {
    const ok = await writeToClipboard(editSubject);
    if (ok) {
      setSubjectCopied(true);
      setTimeout(() => setSubjectCopied(false), 1800);
    }
  }

  async function handleCopyBody() {
    const ok = await writeToClipboard(editBody);
    if (ok) {
      setBodyCopied(true);
      setTimeout(() => setBodyCopied(false), 1800);
    }
  }

  // ── Render ─────────────────────────────────────────────────────────────────

  // Cache probe in progress — show a thin skeleton so the layout doesn't
  // jitter when the cached state finally resolves.
  if (loadingCache) {
    if (compact) {
      return (
        <button
          type="button"
          disabled
          aria-busy="true"
          className="inline-flex w-full items-center justify-center gap-2 rounded-sm bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground opacity-90"
        >
          <Mail size={14} />
          Write intro email
        </button>
      );
    }

    return (
      <div
        className={[
          "rounded-xl border border-dashed border-border bg-surface-2 animate-pulse",
          compact ? "h-9" : "h-10",
        ].join(" ")}
      />
    );
  }

  // No email yet → Generate CTA (+ inline error if the last attempt failed).
  if (!email) {
    return (
      <div className="space-y-2">
        <button
          type="button"
          onClick={handleGenerate}
          disabled={generating}
          className={[
            "w-full inline-flex items-center justify-center gap-2 rounded-sm font-semibold transition-colors",
            compact ? "px-3 py-2 text-xs" : "px-4 py-3 text-sm",
            generating
              ? "bg-primary/10 text-primary border border-primary/20 cursor-wait"
              : "bg-primary text-primary-foreground hover:bg-primary/90",
          ].join(" ")}
        >
          {generating ? (
            <>
              <span className="w-3.5 h-3.5 border-2 border-current border-t-transparent rounded-full animate-spin" />
              Generating…
            </>
          ) : (
            <>
              <Mail size={14} />
              {compact ? "Write intro email" : "Write easy intro email"}
            </>
          )}
        </button>
        {error && (
          <div className="flex items-start gap-2 px-3 py-2 rounded-md bg-warning-bg border border-warning-bd text-warning-fg text-xs">
            <AlertCircle size={13} className="shrink-0 mt-px" />
            <p className="leading-snug">{error}</p>
          </div>
        )}
      </div>
    );
  }

  if (compact) {
    return (
      <div className="space-y-3">
        <p className="inline-flex items-center gap-2 px-2 text-xs font-bold text-foreground">
          <Mail size={13} className="text-primary" />
          Intro email ready
        </p>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              Subject
            </p>
            <button
              type="button"
              onClick={handleCopySubject}
              className="inline-flex items-center gap-1 text-[11px] font-bold text-primary transition-colors hover:text-primary/80"
            >
              {subjectCopied ? <Check size={11} /> : <Copy size={11} />}
              {subjectCopied ? "Copied" : "Copy"}
            </button>
          </div>
          <p className="rounded-lg border border-border bg-surface px-3 py-2 text-xs leading-snug text-foreground">
            {editSubject}
          </p>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              Body
            </p>
            <button
              type="button"
              onClick={handleCopyBody}
              className="inline-flex items-center gap-1 text-[11px] font-bold text-primary transition-colors hover:text-primary/80"
            >
              {bodyCopied ? <Check size={11} /> : <Copy size={11} />}
              {bodyCopied ? "Copied" : "Copy"}
            </button>
          </div>
          <p className="max-h-40 overflow-y-auto whitespace-pre-wrap rounded-lg border border-border bg-surface px-3 py-2 text-xs leading-relaxed text-foreground">
            {editBody}
          </p>
        </div>
      </div>
    );
  }

  // Collapsed state — one-tap expand, label exactly matches spec I6.
  if (!expanded) {
    return (
      <button
        type="button"
        onClick={() => setExpanded(true)}
        className={[
          "w-full inline-flex items-center justify-between gap-2 rounded-sm border border-primary/25 bg-primary/[0.03] font-medium text-foreground hover:bg-primary/[0.06] transition-colors",
          compact ? "px-3 py-2 text-xs" : "px-4 py-3 text-sm",
        ].join(" ")}
      >
        <span className="inline-flex items-center gap-2">
          <Mail size={14} className="text-primary" />
          {compact
            ? "Intro email ready"
            : "Your intro note is ready — tap to expand"}
        </span>
        <ChevronDown size={14} className="text-muted-foreground" />
      </button>
    );
  }

  // Expanded state — editable subject + body with tap-to-copy.
  return (
    <div className="rounded-xl border border-primary/25 bg-primary/[0.02] p-4 space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-[10px] font-bold uppercase tracking-widest text-primary/80 inline-flex items-center gap-1.5">
          <Mail size={11} />
          Your personal note
        </p>
        <button
          type="button"
          onClick={() => setExpanded(false)}
          className="text-muted-foreground hover:text-foreground transition-colors inline-flex items-center gap-1 text-xs"
          aria-label="Collapse email"
        >
          <ChevronUp size={14} />
          Collapse
        </button>
      </div>

      {/* Subject */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <label
            htmlFor={subjectId}
            className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground"
          >
            Subject
          </label>
          <button
            type="button"
            onClick={handleCopySubject}
            className={[
              "inline-flex items-center gap-1 text-[11px] font-medium transition-colors",
              subjectCopied
                ? "text-success-fg"
                : "text-primary hover:text-primary/80",
            ].join(" ")}
          >
            {subjectCopied ? <Check size={11} /> : <Copy size={11} />}
            {subjectCopied ? "Copied" : "Copy"}
          </button>
        </div>
        <input
          id={subjectId}
          type="text"
          value={editSubject}
          onChange={(e) => setEditSubject(e.target.value)}
          onClick={(e) => {
            // Shortcut: clicking on the field while not editing triggers copy.
            // We only auto-copy when the field is currently unfocused — once
            // the user clicks in to edit, further clicks do not copy.
            const input = e.currentTarget;
            if (document.activeElement !== input) void handleCopySubject();
          }}
          className="w-full px-3 py-2 text-sm bg-surface border border-border rounded-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/50 transition-colors"
        />
      </div>

      {/* Body */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <label
            htmlFor={bodyId}
            className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground"
          >
            Body
          </label>
          <button
            type="button"
            onClick={handleCopyBody}
            className={[
              "inline-flex items-center gap-1 text-[11px] font-medium transition-colors",
              bodyCopied
                ? "text-success-fg"
                : "text-primary hover:text-primary/80",
            ].join(" ")}
          >
            {bodyCopied ? <Check size={11} /> : <Copy size={11} />}
            {bodyCopied ? "Copied" : "Copy"}
          </button>
        </div>
        <textarea
          id={bodyId}
          value={editBody}
          onChange={(e) => setEditBody(e.target.value)}
          onClick={(e) => {
            const ta = e.currentTarget;
            if (document.activeElement !== ta) void handleCopyBody();
          }}
          rows={8}
          className="w-full px-3 py-2 text-sm bg-surface border border-border rounded-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/50 transition-colors resize-y min-h-[140px] font-sans leading-relaxed"
        />
      </div>

      <p className="text-[11px] text-muted-foreground/70 leading-snug">
        Tweak anything you'd like, then copy and paste into your email client.
      </p>
    </div>
  );
}
