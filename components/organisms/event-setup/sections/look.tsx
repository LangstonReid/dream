"use client";

/**
 * Look.
 *
 * Colours, logo and type. The contrast helper is the load-bearing part: a
 * brand colour that fails as a button is the single easiest way for an
 * organizer to ship an unreadable portal, so the check runs live and offers a
 * fix. It offers, it never overrides, because some brands will insist.
 */

import { Check, Upload, Wand2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { eventSetup as copy } from "@/lib/copy/event-setup";
import { trackOrg } from "@/lib/organizer/analytics";
import {
  celebrationPalette,
  checkColor,
  deriveSecondary,
  extractLogoColors,
} from "@/lib/organizer/color";
import {
  type CelebrationStyle,
  type ThemeChoice,
  TYPEFACE_PAIRS,
} from "@/lib/organizer/setup-defaults";
import { Field, Group, inputClass, Segmented } from "../controls";
import type { SectionProps } from "./types";

function ColorField({
  label,
  value,
  onChange,
  helper,
  onFocus,
}: {
  label: string;
  value: string;
  onChange: (hex: string) => void;
  helper?: string;
  onFocus?: () => void;
}): React.ReactElement {
  const check = checkColor(value);
  // The native picker emits lowercase and a typed value may not, so both are
  // normalised on the way in and the two inputs always agree.
  const commit = (hex: string) => onChange(hex.toLowerCase());
  const failing = check && !check.passes;

  return (
    <Field label={label} helper={helper}>
      <div className="flex items-center gap-2">
        <input
          type="color"
          aria-label={`${label} swatch`}
          value={value}
          onFocus={onFocus}
          onChange={(e) => commit(e.target.value)}
          className="h-9 w-10 shrink-0 cursor-pointer rounded-sm border border-border bg-background"
        />
        <input
          value={value}
          onFocus={onFocus}
          onChange={(e) => commit(e.target.value)}
          className={`${inputClass} font-mono`}
        />
      </div>

      {failing && (
        <div className="mt-2 rounded-sm border border-warning-bd bg-warning-bg px-2.5 py-2">
          <p className="text-[12px] leading-snug text-warning-fg">
            {check.asButton < 4.5
              ? "Too light for button text."
              : "Too light to read on the page."}{" "}
            {check.suggestion ? "Try this instead." : "Try a darker shade."}
          </p>
          {check.suggestion && (
            <button
              type="button"
              onClick={() => {
                commit(check.suggestion as string);
                trackOrg("setup.contrast_fix_applied", {});
              }}
              className="mt-1.5 inline-flex items-center gap-1.5 rounded-sm border border-border bg-surface px-2 py-1 text-[12px] font-medium text-foreground"
            >
              <span
                className="h-3.5 w-3.5 rounded-full border border-border"
                style={{ backgroundColor: check.suggestion }}
              />
              <span className="font-mono">{check.suggestion}</span>
            </button>
          )}
        </div>
      )}
    </Field>
  );
}

export function LookSection({
  draft,
  patch,
  onFocusField,
}: SectionProps): React.ReactElement {
  const look = draft.look;
  const [swatches, setSwatches] = useState<string[] | null>(null);
  const [extracting, setExtracting] = useState(false);
  const [logoError, setLogoError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const set = <K extends keyof typeof look>(key: K, value: (typeof look)[K]) =>
    patch({ look: { ...look, [key]: value } });

  // A new logo invalidates whatever palette the last one suggested.
  useEffect(() => {
    setSwatches(null);
  }, []);

  async function onLogo(file: File) {
    if (!["image/png", "image/svg+xml", "image/jpeg"].includes(file.type)) {
      setLogoError(copy.logo.wrong_type);
      return;
    }
    if (file.size > 1024 * 1024) {
      setLogoError(copy.logo.too_large);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setLogoError(null);
      set("logoUrl", String(reader.result));
      setSwatches(null);
    };
    reader.onerror = () => setLogoError(copy.logo.unreadable);
    reader.readAsDataURL(file);
  }

  const palette = celebrationPalette(look.primary, look.secondary);

  return (
    <>
      <Group label="Color">
        <ColorField
          label="Primary"
          value={look.primary}
          onFocus={() => onFocusField("welcome", "cta")}
          onChange={(hex) => set("primary", hex)}
          helper="Every button, link and focus ring."
        />
        <ColorField
          label="Secondary"
          value={look.secondary}
          onFocus={() => onFocusField("dreams", null)}
          onChange={(hex) => set("secondary", hex)}
          helper="The step label and part of the celebration. The preview shows it on the Dreams step."
        />
        <button
          type="button"
          onClick={() => set("secondary", deriveSecondary(look.primary))}
          className="text-[12px] font-medium text-primary underline-offset-4 hover:underline"
        >
          Auto-pick a matching secondary
        </button>

        {look.logoUrl && (
          <div>
            <button
              type="button"
              disabled={extracting}
              onClick={async () => {
                setExtracting(true);
                const found = await extractLogoColors(look.logoUrl as string);
                setSwatches(found);
                setExtracting(false);
              }}
              className="inline-flex items-center gap-1.5 rounded-sm border border-border px-2.5 py-1.5 text-[12px] font-medium text-foreground transition-colors hover:border-primary disabled:opacity-60"
            >
              <Wand2 size={13} />
              {extracting ? "Reading logo..." : "Extract from logo"}
            </button>

            {extracting && (
              <div className="mt-2 flex gap-1.5">
                {[0, 1, 2, 3].map((i) => (
                  <span
                    key={i}
                    className="h-7 w-7 rounded-full bg-surface-3 motion-safe:animate-pulse"
                  />
                ))}
              </div>
            )}

            {swatches && swatches.length > 0 && (
              <div className="mt-2">
                <p className="mb-1 text-[11px] text-text-faint">
                  Tap to use as primary, or shift-tap for secondary.
                </p>
                <div className="flex gap-1.5">
                  {swatches.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      aria-label={`Use ${hex}`}
                      onClick={(e) => {
                        if (e.shiftKey) set("secondary", hex);
                        else set("primary", hex);
                        trackOrg("setup.logo_palette_applied", {});
                      }}
                      className="h-7 w-7 rounded-full border border-border transition-transform hover:scale-110"
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>
            )}
            {swatches && swatches.length === 0 && (
              <p className="mt-2 text-[12px] text-text-faint">
                Could not read colours from that file.
              </p>
            )}
          </div>
        )}
      </Group>

      <Group label="Logo">
        <Field
          label="Logo"
          helper="PNG or SVG, up to 1MB. We size it to 20px tall automatically."
          onReset={look.logoUrl ? () => set("logoUrl", null) : null}
          defaultLabel="No logo"
        >
          <input
            ref={fileRef}
            type="file"
            accept="image/png,image/svg+xml,image/jpeg"
            className="sr-only"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void onLogo(file);
              // Lets the same file be chosen again after a rejection.
              e.target.value = "";
            }}
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="flex w-full flex-col items-center gap-2 rounded-sm border border-dashed border-border bg-surface-2 px-4 py-5 transition-colors hover:border-primary"
          >
            {look.logoUrl ? (
              <span className="flex gap-3">
                {/* Both grounds, because a logo that works on paper can
                    disappear on the dark theme. */}
                {["#fcfaf7", "#171b2b"].map((bg) => (
                  <span
                    key={bg}
                    className="flex h-11 w-20 items-center justify-center rounded-sm border border-border"
                    style={{ backgroundColor: bg }}
                  >
                    {/* biome-ignore lint/performance/noImgElement: local data URL */}
                    <img
                      src={look.logoUrl ?? ""}
                      alt="Logo preview"
                      className="max-h-7 max-w-[64px] object-contain"
                    />
                  </span>
                ))}
              </span>
            ) : (
              <Upload size={18} className="text-text-faint" />
            )}
            <span className="text-[12px] font-medium text-muted-foreground">
              {look.logoUrl ? "Replace logo" : "Upload a logo"}
            </span>
          </button>
          {logoError && (
            <p role="alert" className="mt-1.5 text-[12px] text-danger-fg">
              {logoError}
            </p>
          )}
        </Field>
      </Group>

      <Group label="Type">
        <Field label="Typeface pair" helper="Chosen from specimens, not names.">
          <div className="space-y-1.5">
            {TYPEFACE_PAIRS.map((pair) => (
              <button
                key={pair.id}
                type="button"
                onClick={() => set("typefacePair", pair.id)}
                aria-pressed={look.typefacePair === pair.id}
                className={[
                  "block w-full rounded-sm border px-3 py-2.5 text-left transition-colors",
                  look.typefacePair === pair.id
                    ? "border-primary bg-primary-tint"
                    : "border-border hover:border-primary/50",
                ].join(" ")}
              >
                <span
                  className="block text-[17px] leading-tight text-heading"
                  style={{ fontFamily: pair.display }}
                >
                  {draft.details.name}
                </span>
                <span
                  className="mt-0.5 block text-[12px] text-text-dim"
                  style={{ fontFamily: pair.body }}
                >
                  Tell us your biggest dreams.
                </span>
                <span className="mt-1 flex items-center gap-1.5 text-[11px] text-text-faint">
                  {look.typefacePair === pair.id && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-primary-tint px-1.5 py-0.5 font-semibold text-primary">
                      <Check size={9} />
                      Current
                    </span>
                  )}
                  {pair.label}
                </span>
              </button>
            ))}
          </div>
        </Field>
      </Group>

      <Group label="Theme">
        <Segmented
          label="Onboarding theme"
          helper="For the invite, the welcome page, and the steps. After joining, attendees' Home follows their own device."
          value={look.theme}
          onChange={(value) => set("theme", value as ThemeChoice)}
          options={[
            { id: "light", label: "Light" },
            { id: "dark", label: "Dark" },
            { id: "system", label: "Follow device" },
          ]}
        />
      </Group>

      <Group label="Celebration">
        <Segmented
          label="Style"
          value={look.celebration}
          onChange={(value) => {
            set("celebration", value as CelebrationStyle);
            onFocusField("done", "completion");
          }}
          options={[
            { id: "full", label: "Full", note: "Confetti and fireworks." },
            {
              id: "quiet",
              label: "Quiet",
              note: "One soft pulse behind the check.",
            },
            { id: "none", label: "None", note: "A still screen." },
          ]}
        />
        <div>
          <p className="mb-1.5 text-[11px] font-bold uppercase tracking-[0.1em] text-text-faint">
            Celebration confetti colours
          </p>
          <div className="flex gap-1.5">
            {palette.map((hex) => (
              <span
                key={hex}
                title={hex}
                className="h-6 w-6 rounded-full border border-border"
                style={{ backgroundColor: hex }}
              />
            ))}
          </div>
          <p className="mt-1.5 text-[12px] leading-snug text-text-faint">
            Derived from your two colours. Nothing here is fixed.
          </p>
        </div>
      </Group>
    </>
  );
}
