"use client";

import { Check, ChevronDown, Search } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

export interface AdminSelectOption {
  value: string;
  label: string;
}

interface AdminSelectProps {
  options: AdminSelectOption[];
  value: string;
  onChange: (value: string) => void;
  ariaLabel: string;
  className?: string;
  searchable?: boolean;
  searchPlaceholder?: string;
  emptyMessage?: string;
}

export function AdminSelect({
  options,
  value,
  onChange,
  ariaLabel,
  className,
  searchable = false,
  searchPlaceholder = "Search...",
  emptyMessage = "No options found.",
}: AdminSelectProps): React.ReactElement {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);
  const selected = options.find((option) => option.value === value);

  const filteredOptions = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return options;
    return options.filter((option) =>
      option.label.toLowerCase().includes(normalized),
    );
  }, [options, query]);

  useEffect(() => {
    if (!open) return;
    function handlePointerDown(event: MouseEvent) {
      if (!containerRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handlePointerDown);
    return () => document.removeEventListener("mousedown", handlePointerDown);
  }, [open]);

  useEffect(() => {
    if (!open) setQuery("");
  }, [open]);

  function commit(nextValue: string) {
    onChange(nextValue);
    setOpen(false);
  }

  return (
    <div
      ref={containerRef}
      className={["relative min-w-0", className].filter(Boolean).join(" ")}
    >
      <button
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
        className="flex h-full min-h-11 w-full items-center justify-between gap-3 rounded-sm border border-border bg-surface-2 px-4 text-left text-sm text-heading outline-none transition-colors hover:border-primary focus:border-primary sm:min-h-12 sm:px-5 sm:text-base"
      >
        <span className="min-w-0 truncate">
          {selected?.label ?? "Select option"}
        </span>
        <ChevronDown
          size={16}
          className={[
            "shrink-0 text-text-dim transition-transform",
            open ? "rotate-180" : "",
          ].join(" ")}
        />
      </button>

      {open && (
        <div className="absolute left-0 right-0 top-full z-50 mt-1 overflow-hidden rounded-md border border-border bg-surface shadow-xl">
          {searchable && (
            <div className="relative border-b border-border">
              <Search
                size={15}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-text-faint"
              />
              <input
                type="text"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={searchPlaceholder}
                className="h-10 w-full rounded-sm bg-surface pl-9 pr-3 text-sm text-heading outline-none placeholder:text-text-faint focus:bg-surface-2"
              />
            </div>
          )}

          {filteredOptions.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-text-dim">
              {emptyMessage}
            </p>
          ) : (
            <div role="listbox" className="max-h-72 overflow-y-auto py-1">
              {filteredOptions.map((option) => {
                const isSelected = option.value === value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => commit(option.value)}
                    className={[
                      "flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left text-sm transition-colors",
                      isSelected
                        ? "bg-warning-bg font-medium text-primary"
                        : "text-heading hover:bg-surface-2",
                    ].join(" ")}
                  >
                    <span className="min-w-0 truncate">{option.label}</span>
                    {isSelected && <Check size={14} className="shrink-0" />}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
