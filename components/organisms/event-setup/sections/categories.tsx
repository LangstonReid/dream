"use client";

/**
 * Categories.
 *
 * The category board is the vocabulary of the room. An alumni network and a
 * founders dinner should not meet the same eight chips, so the organizer moves
 * them between Showing and Available and the preview's chip grid reflows as
 * they drag.
 *
 * Drag is offered with keyboard equivalents beside it, because a board that
 * only works with a mouse is a board half the people cannot use.
 */

import { GripVertical, Pencil, Plus, X } from "lucide-react";
import { useState } from "react";

import { eventSetup as copy } from "@/lib/copy/event-setup";
import type { CategoryKey, Side } from "@/lib/onboarding/types";
import {
  attendeeChipLabel,
  availableCategories,
  COPY_DEFAULTS,
  MAX_SHOWING,
  MIN_SHOWING,
  SHOWING_FIELD,
  type ShowingCategory,
} from "@/lib/organizer/setup-defaults";
import { categoryLabel } from "@/lib/organizer/vocabulary";
import {
  Field,
  Group,
  inputClass,
  Segmented,
  SoonRow,
  TextField,
  Toggle,
} from "../controls";
import type { SectionProps } from "./types";

export function CategoriesSection({
  draft,
  patch,
  onFocusField,
}: SectionProps): React.ReactElement {
  const cats = draft.categories;
  // Dreams and Gives are two lists of the same shape. Everything below works
  // on whichever one is chosen, so the Give side behaves exactly like Dreams.
  const [side, setSide] = useState<Side>("dream");
  const field = SHOWING_FIELD[side];
  const showing = cats[field];
  const available = availableCategories(showing);
  const previewScreen = side === "dream" ? "dreams" : "gives";

  const [dragging, setDragging] = useState<string | null>(null);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [bounced, setBounced] = useState(false);

  const set = <K extends keyof typeof cats>(key: K, value: (typeof cats)[K]) =>
    patch({ categories: { ...cats, [key]: value } });

  function copyFromDreams() {
    set(
      "giveShowing",
      cats.showing.map((entry) => ({ ...entry })),
    );
    onFocusField("gives", "chips");
  }

  /** A rejected drop shakes the count rather than throwing an error. */
  const bounce = () => {
    setBounced(true);
    setTimeout(() => setBounced(false), 400);
  };

  function addCategory(key: string) {
    if (showing.length >= MAX_SHOWING) return bounce();
    set(field, [
      ...showing,
      { key: key as CategoryKey, labelOverride: null, meaningOverride: null },
    ]);
    onFocusField(previewScreen, "chips");
  }

  function removeCategory(key: string) {
    if (showing.length <= MIN_SHOWING) return bounce();
    set(
      "showing",
      showing.filter((c) => c.key !== key),
    );
    onFocusField(previewScreen, "chips");
  }

  function move(key: string, delta: number) {
    const index = showing.findIndex((c) => c.key === key);
    const next = index + delta;
    if (index < 0 || next < 0 || next >= showing.length) return;
    const reordered = [...showing];
    const [row] = reordered.splice(index, 1);
    reordered.splice(next, 0, row);
    set(field, reordered);
    onFocusField(previewScreen, "chips");
  }

  function dropOn(key: string) {
    if (!dragging || dragging === key) return;
    const from = showing.findIndex((c) => c.key === dragging);
    const to = showing.findIndex((c) => c.key === key);
    if (from < 0 || to < 0) return;
    const reordered = [...showing];
    const [row] = reordered.splice(from, 1);
    reordered.splice(to, 0, row);
    set(field, reordered);
  }

  const patchShowing = (key: string, next: Partial<ShowingCategory>) =>
    set(
      "showing",
      showing.map((c) => (c.key === key ? { ...c, ...next } : c)),
    );

  const countWarm =
    showing.length <= MIN_SHOWING || showing.length >= MAX_SHOWING;

  return (
    <Group label="Categories">
      <Segmented
        label={copy.categories.side_label}
        value={side}
        onChange={(value) => {
          setSide(value as Side);
          setRenaming(null);
          onFocusField(value === "dream" ? "dreams" : "gives", "chips");
        }}
        options={[
          { id: "dream", label: copy.categories.dreams },
          { id: "give", label: copy.categories.gives },
        ]}
      />
      {side === "give" && (
        <div>
          <button
            type="button"
            onClick={copyFromDreams}
            className="text-[12px] font-medium text-primary underline-offset-4 hover:underline"
          >
            {copy.categories.copy_from_dreams}
          </button>
          <p className="mt-0.5 text-[11px] text-text-faint">
            {copy.categories.copy_from_dreams_helper}
          </p>
        </div>
      )}
      <Field
        label="What attendees can pick from"
        helper="Drag the handle to reorder, or use the arrows. The names underneath are ours; the top line is what attendees tap."
      >
        <p
          className={[
            "mb-2 text-[12px] font-semibold tabular-nums",
            countWarm ? "text-warning-fg" : "text-text-faint",
            bounced ? "motion-safe:animate-[ob-shake_0.4s_ease-in-out]" : "",
          ].join(" ")}
        >
          {showing.length} showing, of {MIN_SHOWING} to {MAX_SHOWING} allowed
        </p>

        <div className="grid grid-cols-2 gap-2">
          {/* Showing */}
          <div className="rounded-sm border border-border bg-surface-2 p-2">
            <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-text-faint">
              Showing
            </p>
            <ul className="space-y-1">
              {showing.map((entry, i) => {
                const label = attendeeChipLabel(
                  entry.key,
                  side,
                  entry.labelOverride,
                );
                return (
                  <li
                    key={entry.key}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => dropOn(entry.key)}
                  >
                    <div
                      className={[
                        "group flex items-center gap-1 rounded-sm border bg-surface px-1.5 py-1 transition-colors",
                        dragging === entry.key
                          ? "border-primary opacity-60"
                          : "border-border",
                      ].join(" ")}
                    >
                      {/*
                          Drag lives on the handle, not the row: a row-wide
                          drag target is not reachable by keyboard, and the
                          arrows beside it are the keyboard path either way.
                        */}
                      <button
                        type="button"
                        draggable
                        aria-label={`Reorder ${label}`}
                        onDragStart={() => setDragging(entry.key)}
                        onDragEnd={() => setDragging(null)}
                        className="shrink-0 cursor-grab text-text-faint"
                      >
                        <GripVertical size={12} />
                      </button>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[12px] text-foreground">
                          {label}
                        </span>
                        <span className="block truncate text-[10px] text-text-faint">
                          {categoryLabel(entry.key)}
                        </span>
                      </span>
                      <span className="flex shrink-0 items-center">
                        <button
                          type="button"
                          aria-label={`Move ${label} up`}
                          disabled={i === 0}
                          onClick={() => move(entry.key, -1)}
                          className="rounded-sm px-0.5 text-[10px] text-text-faint hover:text-foreground disabled:opacity-30"
                        >
                          ▲
                        </button>
                        <button
                          type="button"
                          aria-label={`Move ${label} down`}
                          disabled={i === showing.length - 1}
                          onClick={() => move(entry.key, 1)}
                          className="rounded-sm px-0.5 text-[10px] text-text-faint hover:text-foreground disabled:opacity-30"
                        >
                          ▼
                        </button>
                        <button
                          type="button"
                          aria-label={`Rename ${label}`}
                          onClick={() =>
                            setRenaming(
                              renaming === entry.key ? null : entry.key,
                            )
                          }
                          className="rounded-sm p-0.5 text-text-faint hover:text-foreground"
                        >
                          <Pencil size={11} />
                        </button>
                        <button
                          type="button"
                          aria-label={`Remove ${label}`}
                          onClick={() => removeCategory(entry.key)}
                          className="rounded-sm p-0.5 text-text-faint hover:text-danger-fg"
                        >
                          <X size={11} />
                        </button>
                      </span>
                    </div>
                    {renaming === entry.key && (
                      <div className="mt-1 space-y-2 rounded-sm border border-primary bg-surface px-2.5 py-2.5">
                        <label className="block">
                          <span className="mb-0.5 block text-[11px] font-semibold text-foreground">
                            Chip label
                          </span>
                          <span className="mb-1 block text-[11px] text-text-faint">
                            What attendees tap. Up to 18 characters.
                          </span>
                          <input
                            aria-label="Chip label"
                            value={entry.labelOverride ?? ""}
                            placeholder={attendeeChipLabel(entry.key, side)}
                            maxLength={18}
                            onChange={(e) =>
                              patchShowing(entry.key, {
                                labelOverride: e.target.value || null,
                              })
                            }
                            className={`${inputClass} py-1 text-[12px]`}
                          />
                        </label>
                        <label className="block">
                          <span className="mb-0.5 block text-[11px] font-semibold text-foreground">
                            One-line description
                          </span>
                          <span className="mb-1 block text-[11px] text-text-faint">
                            Shown under the grid once this chip is picked.
                          </span>
                          <input
                            aria-label="One-line description"
                            value={entry.meaningOverride ?? ""}
                            placeholder="What this covers, in one line"
                            onChange={(e) =>
                              patchShowing(entry.key, {
                                meaningOverride: e.target.value || null,
                              })
                            }
                            className={`${inputClass} py-1 text-[12px]`}
                          />
                        </label>
                        <div className="flex items-center justify-between gap-2 pt-0.5">
                          {entry.labelOverride || entry.meaningOverride ? (
                            <button
                              type="button"
                              onClick={() =>
                                patchShowing(entry.key, {
                                  labelOverride: null,
                                  meaningOverride: null,
                                })
                              }
                              className="text-[11px] font-medium text-primary underline-offset-4 hover:underline"
                            >
                              Reset to default
                            </button>
                          ) : (
                            <span />
                          )}
                          <button
                            type="button"
                            onClick={() => setRenaming(null)}
                            className="rounded-sm border border-border px-2 py-1 text-[11px] font-semibold text-foreground transition-colors hover:border-primary"
                          >
                            Done
                          </button>
                        </div>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Available */}
          <div className="rounded-sm border border-dashed border-border p-2">
            <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-text-faint">
              Available
            </p>
            {available.length === 0 ? (
              <p className="text-[12px] text-text-faint">
                Every category is showing.
              </p>
            ) : (
              <ul className="space-y-1">
                {available.map((option) => (
                  <li key={option.value}>
                    <button
                      type="button"
                      onClick={() => addCategory(option.value)}
                      className="flex w-full items-center gap-1.5 rounded-sm border border-border bg-surface px-1.5 py-1 text-left text-[12px] text-muted-foreground transition-colors hover:border-primary hover:text-foreground"
                    >
                      <Plus size={11} className="shrink-0" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate">
                          {attendeeChipLabel(option.value, side)}
                        </span>
                        <span className="block truncate text-[10px] text-text-faint">
                          {option.label}
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </Field>

      <SoonRow
        label="Add a category of your own"
        helper="Name it and pick which existing category it behaves like."
      />

      <Toggle
        label="Let attendees write their own"
        checked={cats.freeWrite.enabled}
        onFocus={() => onFocusField(previewScreen, "chips")}
        onChange={(enabled) => set("freeWrite", { ...cats.freeWrite, enabled })}
        helper="The free line under the chip grid, for anything that does not fit."
      />
      {cats.freeWrite.enabled && (
        <TextField
          label="Free line placeholder"
          value={cats.freeWrite.placeholder}
          onChange={(placeholder) =>
            set("freeWrite", { ...cats.freeWrite, placeholder })
          }
          placeholder={COPY_DEFAULTS.freeWritePlaceholder}
        />
      )}
    </Group>
  );
}
