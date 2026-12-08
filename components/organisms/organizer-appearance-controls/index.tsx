"use client";

/**
 * Theme, accent and density.
 *
 * Rendered on the Overview and again on the Account page. Both mount this
 * same component, so the two copies cannot describe different settings.
 */

import { useTheme } from "next-themes";
import { useEffect, useState } from "react";

import { leaveDevicePref } from "@/components/dream/dream-scope";
import {
  ACCENTS,
  type AccentId,
  type Density,
  useAppearance,
} from "@/lib/organizer/appearance";

function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: Array<{ id: T; label: string }>;
  onChange: (id: T) => void;
}): React.ReactElement {
  return (
    <div>
      <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-text-faint">
        {label}
      </p>
      <div className="mt-1.5 inline-flex w-full rounded-sm border border-border bg-surface-2 p-0.5">
        {options.map((option) => (
          <button
            key={option.id}
            type="button"
            onClick={() => onChange(option.id)}
            aria-pressed={value === option.id}
            className={[
              "flex-1 rounded-[3px] px-2 py-1.5 text-[12px] font-semibold transition-colors",
              value === option.id
                ? "bg-surface text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground",
            ].join(" ")}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function OrganizerAppearanceControls(): React.ReactElement {
  const { theme, setTheme } = useTheme();
  const { accent, density, setAccent, setDensity, reset } = useAppearance();
  const [mounted, setMounted] = useState(false);

  // next-themes only knows the chosen theme in the browser.
  useEffect(() => setMounted(true), []);

  return (
    <div className="space-y-4">
      <Segmented
        label="Theme"
        value={
          (mounted && theme === "dark" ? "dark" : "light") as "light" | "dark"
        }
        options={[
          { id: "light", label: "Light" },
          { id: "dark", label: "Dark" },
        ]}
        onChange={(next) => {
          leaveDevicePref();
          setTheme(next);
        }}
      />

      <div>
        <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-text-faint">
          Accent
        </p>
        <div className="mt-1.5 flex gap-2">
          {ACCENTS.map((swatch) => (
            <button
              key={swatch.id}
              type="button"
              aria-label={swatch.label}
              aria-pressed={accent === swatch.id}
              onClick={() => setAccent(swatch.id as AccentId)}
              className={[
                "h-7 w-7 rounded-full border-2 transition-transform",
                accent === swatch.id
                  ? "scale-110 border-foreground"
                  : "border-transparent hover:scale-105",
              ].join(" ")}
              style={{ backgroundColor: swatch.token }}
            />
          ))}
        </div>
      </div>

      <Segmented
        label="Density"
        value={density}
        options={[
          { id: "comfortable" as Density, label: "Comfortable" },
          { id: "compact" as Density, label: "Compact" },
        ]}
        onChange={setDensity}
      />

      <button
        type="button"
        onClick={() => {
          reset();
          leaveDevicePref();
          setTheme("light");
        }}
        className="text-[12px] font-medium text-muted-foreground underline underline-offset-4 transition-colors hover:text-foreground"
      >
        Reset
      </button>
    </div>
  );
}
