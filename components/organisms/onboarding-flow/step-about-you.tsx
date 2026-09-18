"use client";

import { ArrowLeft, ArrowRight } from "lucide-react";

/**
 * Optional demographics: race, age, location. Every field is optional and
 * every field offers "Prefer not to say". Organizers see counts for the whole
 * room, never a person's answers, and the matcher ignores these unless the
 * event has explicitly turned that on (it is off by default and not exposed).
 */

export interface AboutYou {
  race: string;
  age: string;
  location: string;
}

export const EMPTY_ABOUT_YOU: AboutYou = { race: "", age: "", location: "" };

const PREFER_NOT = "Prefer not to say";

export const RACE_OPTIONS = [
  "Asian",
  "Black or African",
  "Hispanic or Latino",
  "Middle Eastern or North African",
  "Native American or Indigenous",
  "Pacific Islander",
  "White",
  "Two or more",
  PREFER_NOT,
] as const;

export const AGE_OPTIONS = [
  "Under 18",
  "18 to 24",
  "25 to 34",
  "35 to 44",
  "45 to 54",
  "55 to 64",
  "65 and over",
  PREFER_NOT,
] as const;

interface Props {
  value: AboutYou;
  onChange: (next: AboutYou) => void;
  onBack: () => void;
  onNext: () => void;
}

export function StepAboutYou({ value, onChange, onBack, onNext }: Props) {
  const set = (patch: Partial<AboutYou>) => onChange({ ...value, ...patch });

  return (
    <div className="mx-auto w-full max-w-xl">
      <p className="mb-6 text-sm leading-relaxed text-muted-foreground">
        Used only to show your host who the room reaches, as totals. Nobody sees
        your individual answers, and none of this affects who you match with.
        Every field is optional.
      </p>

      <div className="space-y-5">
        <div className="space-y-1.5">
          <label
            htmlFor="about-race"
            className="text-sm font-medium text-foreground"
          >
            Race or ethnicity{" "}
            <span className="font-normal text-muted-foreground">Optional</span>
          </label>
          <select
            id="about-race"
            value={value.race}
            onChange={(e) => set({ race: e.target.value })}
            className="w-full rounded-lg border border-border bg-surface px-3 py-2.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
          >
            <option value="">Choose one</option>
            {RACE_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="about-age"
            className="text-sm font-medium text-foreground"
          >
            Age{" "}
            <span className="font-normal text-muted-foreground">Optional</span>
          </label>
          <select
            id="about-age"
            value={value.age}
            onChange={(e) => set({ age: e.target.value })}
            className="w-full rounded-lg border border-border bg-surface px-3 py-2.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
          >
            <option value="">Choose one</option>
            {AGE_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="about-location"
            className="text-sm font-medium text-foreground"
          >
            Where you live{" "}
            <span className="font-normal text-muted-foreground">Optional</span>
          </label>
          <input
            id="about-location"
            type="text"
            value={value.location}
            maxLength={100}
            placeholder="City, country"
            onChange={(e) => set({ location: e.target.value })}
            className="w-full rounded-lg border border-border bg-surface px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:ring-2 focus:ring-primary/40"
          />
        </div>
      </div>

      <div className="mt-8 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft size={16} /> Back
        </button>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              onChange(EMPTY_ABOUT_YOU);
              onNext();
            }}
            className="rounded-full px-4 py-2.5 text-sm font-medium text-muted-foreground hover:text-foreground"
          >
            Skip
          </button>
          <button
            type="button"
            onClick={onNext}
            className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-primary/90"
          >
            Continue <ArrowRight size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}
