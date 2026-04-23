"use client";

import { Check, ChevronDown, Search } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";

interface SearchableSelectOption {
  value: string;
  label: string;
}

interface SearchableSelectProps {
  options: SearchableSelectOption[];
  value?: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  placeholder?: string;
  searchPlaceholder?: string;
  emptyMessage?: string;
  disabled?: boolean;
  error?: boolean;
  /** Controls the underlying button id so a <Label htmlFor> can target it. */
  id?: string;
  name?: string;
}

/**
 * Accessible searchable combobox. Closed state looks like a regular select —
 * click/focus opens a panel with a search input that filters the options
 * list. Keyboard: ↑/↓/Enter/Esc, typing focuses the search box automatically.
 */
export function SearchableSelect({
  options,
  value,
  onChange,
  onBlur,
  placeholder = "Select…",
  searchPlaceholder = "Search…",
  emptyMessage = "No matches.",
  disabled = false,
  error = false,
  id,
  name,
}: SearchableSelectProps): React.ReactElement {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);

  const containerRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const autoId = useId();
  const buttonId = id ?? `searchable-select-${autoId}`;

  const selected = options.find((o) => o.value === value) ?? null;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((o) => o.label.toLowerCase().includes(q));
  }, [options, query]);

  useEffect(() => {
    if (!open) return;
    function handleClickOutside(event: MouseEvent) {
      if (!containerRef.current?.contains(event.target as Node)) {
        setOpen(false);
        onBlur?.();
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [open, onBlur]);

  useEffect(() => {
    if (open) {
      // Slight delay lets the panel mount before the input steals focus.
      const t = setTimeout(() => searchRef.current?.focus(), 10);
      const idx = options.findIndex((o) => o.value === value);
      setActiveIndex(idx >= 0 ? idx : 0);
      return () => clearTimeout(t);
    }
    setQuery("");
  }, [open, options, value]);

  useEffect(() => {
    // Keep the highlighted option inside the scroll viewport.
    const el = listRef.current?.querySelector<HTMLLIElement>(
      `[data-index="${activeIndex}"]`,
    );
    el?.scrollIntoView({ block: "nearest" });
  }, [activeIndex]);

  function commit(option: SearchableSelectOption) {
    onChange(option.value);
    setOpen(false);
    onBlur?.();
  }

  function handleKey(event: React.KeyboardEvent) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((i) => Math.min(filtered.length - 1, i + 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((i) => Math.max(0, i - 1));
    } else if (event.key === "Enter") {
      event.preventDefault();
      const opt = filtered[activeIndex];
      if (opt) commit(opt);
    } else if (event.key === "Escape") {
      event.preventDefault();
      setOpen(false);
      onBlur?.();
    }
  }

  return (
    <div className="relative" ref={containerRef}>
      {name && <input type="hidden" name={name} value={value ?? ""} />}
      <button
        type="button"
        id={buttonId}
        disabled={disabled}
        onClick={() => !disabled && setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={[
          "w-full px-4 py-3 text-base leading-normal text-left",
          "bg-card border rounded-md outline-none",
          "transition-[border-color,box-shadow] duration-200 ease-in-out",
          "focus:border-primary focus:ring-1 focus:ring-primary",
          "disabled:opacity-50 disabled:cursor-not-allowed disabled:bg-muted",
          "flex items-center justify-between gap-2",
          error
            ? "border-destructive focus:border-destructive focus:ring-destructive"
            : "border-input",
        ].join(" ")}
      >
        <span
          className={selected ? "text-foreground" : "text-muted-foreground"}
        >
          {selected?.label ?? placeholder}
        </span>
        <ChevronDown
          size={16}
          className={[
            "text-muted-foreground shrink-0 transition-transform",
            open ? "rotate-180" : "",
          ].join(" ")}
        />
      </button>

      {open && (
        <div className="absolute z-50 top-full mt-1 left-0 right-0 rounded-xl border border-border bg-white shadow-lg overflow-hidden">
          <div className="relative border-b border-border/60">
            <Search
              size={14}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
            />
            <input
              ref={searchRef}
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setActiveIndex(0);
              }}
              onKeyDown={handleKey}
              placeholder={searchPlaceholder}
              className="w-full pl-9 pr-3 py-2.5 text-sm bg-transparent focus:outline-none"
            />
          </div>

          {filtered.length === 0 ? (
            <div className="px-3 py-6 text-center text-sm text-muted-foreground italic">
              {emptyMessage}
            </div>
          ) : (
            <ul ref={listRef} className="max-h-60 overflow-y-auto py-1">
              {filtered.map((opt, i) => {
                const isActive = i === activeIndex;
                const isSelected = opt.value === value;
                return (
                  <li key={opt.value} data-index={i}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onMouseEnter={() => setActiveIndex(i)}
                      onClick={() => commit(opt)}
                      className={[
                        "w-full px-3 py-2 text-left text-sm flex items-center justify-between gap-2 transition-colors",
                        isActive ? "bg-primary/10" : "hover:bg-black/[0.03]",
                        isSelected
                          ? "text-primary font-medium"
                          : "text-foreground",
                      ].join(" ")}
                    >
                      <span>{opt.label}</span>
                      {isSelected && <Check size={13} className="shrink-0" />}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
