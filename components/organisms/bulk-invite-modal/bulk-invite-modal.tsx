"use client";

import { CheckCircle, Upload, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/atoms/button/button";
import { useBulkInvite } from "@/lib/hooks/use-attendees";
import type { Event } from "@/types/entities";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function deriveNameFromEmail(email: string): string {
  const local = email.split("@")[0];
  return local
    .split(/[._-]/)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

function parseEmails(raw: string): {
  valid: { name: string; email: string }[];
  invalid: string[];
} {
  const tokens = raw
    .split(/[\n,]+/)
    .map((t) => t.trim().toLowerCase())
    .filter(Boolean);

  const seen = new Set<string>();
  const valid: { name: string; email: string }[] = [];
  const invalid: string[] = [];

  for (const token of tokens) {
    if (seen.has(token)) continue;
    seen.add(token);
    if (EMAIL_RE.test(token)) {
      valid.push({ email: token, name: deriveNameFromEmail(token) });
    } else {
      invalid.push(token);
    }
  }
  return { valid, invalid };
}

function parseCsv(text: string): {
  valid: { name: string; email: string }[];
  invalid: string[];
} {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return { valid: [], invalid: [] };

  // Detect and skip header
  const firstLower = lines[0].toLowerCase();
  const dataLines =
    firstLower.includes("email") || firstLower.includes("name")
      ? lines.slice(1)
      : lines;

  const seen = new Set<string>();
  const valid: { name: string; email: string }[] = [];
  const invalid: string[] = [];

  for (const line of dataLines) {
    const cols = line.split(",").map((c) => c.trim().replace(/^"|"$/g, ""));
    let name = "";
    let email = "";

    if (cols.length === 1) {
      email = cols[0].toLowerCase();
      name = deriveNameFromEmail(email);
    } else if (cols.length >= 2) {
      // Detect which column is email
      if (EMAIL_RE.test(cols[0])) {
        email = cols[0].toLowerCase();
        name = cols[1] || deriveNameFromEmail(email);
      } else {
        name = cols[0];
        email = cols[1].toLowerCase();
      }
    }

    if (!email) {
      invalid.push(line);
      continue;
    }
    if (seen.has(email)) continue;
    seen.add(email);

    if (EMAIL_RE.test(email)) {
      valid.push({ email, name: name || deriveNameFromEmail(email) });
    } else {
      invalid.push(line);
    }
  }
  return { valid, invalid };
}

type Tab = "paste" | "csv";

interface BulkInviteModalProps {
  event: Event;
  isOpen: boolean;
  onClose: () => void;
}

export function BulkInviteModal({
  event,
  isOpen,
  onClose,
}: BulkInviteModalProps) {
  const [tab, setTab] = useState<Tab>("paste");
  const [pasteValue, setPasteValue] = useState("");
  const [csvResult, setCsvResult] = useState<{
    valid: { name: string; email: string }[];
    invalid: string[];
  } | null>(null);
  const [csvFileName, setCsvFileName] = useState("");
  const [result, setResult] = useState<{
    added: number;
    skipped: number;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const bulkInvite = useBulkInvite(event.id);

  const pasteResult = parseEmails(pasteValue);
  const activeResult =
    tab === "paste" ? pasteResult : (csvResult ?? { valid: [], invalid: [] });
  const canSubmit = activeResult.valid.length > 0 && !bulkInvite.isPending;

  // Reset on close
  useEffect(() => {
    if (!isOpen) {
      setTimeout(() => {
        setPasteValue("");
        setCsvResult(null);
        setCsvFileName("");
        setResult(null);
        setTab("paste");
        bulkInvite.reset();
      }, 200);
    }
  }, [isOpen, bulkInvite.reset]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCsvFileName(file.name);
    const reader = new FileReader();
    reader.onload = (ev) => {
      const text = ev.target?.result as string;
      setCsvResult(parseCsv(text));
    };
    reader.readAsText(file);
    // Reset input so same file can be re-selected
    e.target.value = "";
  };

  const handleSubmit = async () => {
    if (!canSubmit) return;
    try {
      const res = await bulkInvite.mutateAsync(activeResult.valid);
      setResult({
        added: res.data?.added ?? 0,
        skipped: res.data?.skipped ?? 0,
      });
      setTimeout(() => onClose(), 2500);
    } catch {
      // error shown via bulkInvite.error
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        type="button"
        aria-label="Close"
        tabIndex={-1}
        className="absolute inset-0 cursor-default bg-black/30 backdrop-blur-sm"
        onClick={onClose}
      />
      <div className="relative bg-surface rounded-xl shadow-[var(--card-shadow)] w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border shrink-0">
          <div>
            <h2 className="text-base font-semibold text-foreground">
              Bulk Invite
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">{event.name}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-muted-foreground hover:text-foreground transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Success screen */}
        {result ? (
          <div className="flex flex-col items-center justify-center py-12 px-6 text-center gap-3">
            <CheckCircle size={40} className="text-primary" />
            <p className="text-lg font-semibold text-foreground">
              {result.added} invite{result.added !== 1 ? "s" : ""} sent
            </p>
            {result.skipped > 0 && (
              <p className="text-sm text-muted-foreground">
                {result.skipped} skipped (already invited)
              </p>
            )}
          </div>
        ) : (
          <>
            {/* Tabs */}
            <div className="flex border-b border-border shrink-0">
              {(["paste", "csv"] as Tab[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTab(t)}
                  className={`flex-1 py-2.5 text-sm font-medium transition-colors ${
                    tab === t
                      ? "text-primary border-b-2 border-primary"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {t === "paste" ? "Paste Emails" : "Upload CSV"}
                </button>
              ))}
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
              {tab === "paste" ? (
                <>
                  <textarea
                    value={pasteValue}
                    onChange={(e) => setPasteValue(e.target.value)}
                    rows={8}
                    placeholder={
                      "jane@example.com, bob@company.com\nalice@startup.io"
                    }
                    className="w-full px-3 py-2.5 text-sm bg-surface-2 border border-border rounded-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary transition-colors resize-none font-mono"
                  />
                  {pasteValue.trim() && (
                    <div className="space-y-1">
                      {pasteResult.valid.length > 0 && (
                        <p className="text-xs text-primary font-medium">
                          {pasteResult.valid.length} valid email
                          {pasteResult.valid.length !== 1 ? "s" : ""} detected
                        </p>
                      )}
                      {pasteResult.invalid.length > 0 && (
                        <div>
                          <p className="text-xs text-destructive font-medium mb-1">
                            {pasteResult.invalid.length} invalid:
                          </p>
                          <div className="flex flex-wrap gap-1">
                            {pasteResult.invalid.map((v) => (
                              <span
                                key={v}
                                className="text-[11px] bg-destructive/10 text-destructive px-2 py-0.5 rounded-full"
                              >
                                {v}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="flex w-full flex-col items-center justify-center border-2 border-dashed border-border rounded-xl py-8 px-4 cursor-pointer hover:border-primary/40 hover:bg-primary/[0.02] transition-colors text-center"
                  >
                    <Upload size={22} className="text-muted-foreground mb-2" />
                    <p className="text-sm text-foreground font-medium">
                      {csvFileName || "Click to upload a CSV file"}
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">
                      Accepts{" "}
                      <code className="text-xs bg-surface-2 px-1 rounded">
                        email
                      </code>{" "}
                      or{" "}
                      <code className="text-xs bg-surface-2 px-1 rounded">
                        name, email
                      </code>{" "}
                      columns · max 200 rows
                    </p>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".csv,text/csv"
                      className="hidden"
                      onChange={handleFileChange}
                    />
                  </button>

                  {csvResult && (
                    <>
                      {csvResult.valid.length > 0 && (
                        <div>
                          <p className="text-xs text-primary font-medium mb-2">
                            {csvResult.valid.length} row
                            {csvResult.valid.length !== 1 ? "s" : ""} ready to
                            send
                          </p>
                          <div className="border border-border rounded-lg overflow-hidden max-h-48 overflow-y-auto">
                            <table className="w-full text-xs">
                              <thead className="bg-surface-2 sticky top-0">
                                <tr>
                                  <th className="text-left px-3 py-2 font-semibold text-muted-foreground">
                                    Name
                                  </th>
                                  <th className="text-left px-3 py-2 font-semibold text-muted-foreground">
                                    Email
                                  </th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-border/50">
                                {csvResult.valid.map((r) => (
                                  <tr key={r.email}>
                                    <td className="px-3 py-1.5 text-foreground">
                                      {r.name}
                                    </td>
                                    <td className="px-3 py-1.5 text-muted-foreground">
                                      {r.email}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      )}
                      {csvResult.invalid.length > 0 && (
                        <p className="text-xs text-destructive">
                          {csvResult.invalid.length} row
                          {csvResult.invalid.length !== 1 ? "s" : ""} skipped
                          (invalid format)
                        </p>
                      )}
                    </>
                  )}
                </>
              )}

              {bulkInvite.isError && (
                <p className="text-xs text-destructive bg-destructive/10 border border-destructive/20 rounded-lg px-3 py-2">
                  {bulkInvite.error instanceof Error
                    ? bulkInvite.error.message
                    : "Something went wrong. Please try again."}
                </p>
              )}
            </div>

            {/* Footer */}
            <div className="px-6 py-4 border-t border-border shrink-0 flex gap-3">
              <Button
                variant="outline"
                onClick={onClose}
                className="flex-1"
                disabled={bulkInvite.isPending}
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                onClick={handleSubmit}
                disabled={!canSubmit}
                className="flex-1 flex items-center justify-center gap-2"
              >
                {bulkInvite.isPending
                  ? "Sending..."
                  : `Send ${activeResult.valid.length > 0 ? activeResult.valid.length : ""} Invite${activeResult.valid.length !== 1 ? "s" : ""}`}
              </Button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
