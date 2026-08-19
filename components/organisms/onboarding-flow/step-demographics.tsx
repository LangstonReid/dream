"use client";

import { Globe, Users } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/atoms/button/button";
import { StepIndicator } from "./step-indicator";

export interface DemographicsData {
  ageRange: string;
  race: string;
  region: string;
}

const AGE_RANGES = [
  { value: "18-24", label: "18–24" },
  { value: "25-34", label: "25–34" },
  { value: "35-44", label: "35–44" },
  { value: "45-54", label: "45–54" },
  { value: "55-64", label: "55–64" },
  { value: "65+", label: "65+" },
];

const RACE_OPTIONS = [
  { value: "asian", label: "Asian" },
  { value: "black", label: "Black or African American" },
  { value: "hispanic_latino", label: "Hispanic or Latino" },
  { value: "indigenous", label: "Indigenous or Native" },
  { value: "middle_eastern", label: "Middle Eastern or North African" },
  { value: "pacific_islander", label: "Native Hawaiian or Pacific Islander" },
  { value: "white", label: "White or European" },
  { value: "multiracial", label: "Multiracial / Mixed" },
  { value: "other", label: "Other" },
  { value: "prefer_not_to_say", label: "Prefer not to say" },
];

interface StepDemographicsProps {
  currentStep: number;
  totalSteps: number;
  onNext: (data: DemographicsData) => void;
  onBack: () => void;
}

export function StepDemographics({
  currentStep,
  totalSteps,
  onNext,
  onBack,
}: StepDemographicsProps) {
  const [ageRange, setAgeRange] = useState("");
  const [race, setRace] = useState("");
  const [region, setRegion] = useState("");

  function handleContinue() {
    onNext({ ageRange, race, region });
  }

  function handleSkip() {
    onNext({ ageRange: "", race: "", region: "" });
  }

  return (
    <div className="min-h-screen bg-background flex items-start justify-center py-12 px-6">
      <div className="max-w-md w-full">
        <StepIndicator currentStep={currentStep} totalSteps={totalSteps} />

        <div className="flex items-center gap-2 mb-1">
          <Users size={20} className="text-primary" />
          <h1 className="text-2xl font-bold bg-gradient-to-r from-primary to-foreground bg-clip-text text-transparent">
            A few more details
          </h1>
        </div>
        <p className="text-sm text-muted-foreground mb-8">
          Help us understand the community better. This data is aggregated and
          never shared individually.
        </p>

        <div className="bg-surface border border-border rounded-xl p-6 sm:p-8 space-y-5">
          {/* Age Range */}
          <div className="space-y-1.5">
            <label className="text-sm font-medium text-foreground">
              Age Range{" "}
              <span className="text-muted-foreground font-normal">
                (optional)
              </span>
            </label>
            <select
              value={ageRange}
              onChange={(e) => setAgeRange(e.target.value)}
              className="w-full px-4 py-2.5 text-sm bg-surface-2 border border-border rounded-sm text-foreground focus:outline-none focus:border-primary transition-colors appearance-none"
            >
              <option value="">Select...</option>
              {AGE_RANGES.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>

          {/* Race / Ethnicity */}
          <div className="space-y-1.5">
            <label className="text-sm font-medium text-foreground">
              Race / Ethnicity{" "}
              <span className="text-muted-foreground font-normal">
                (optional)
              </span>
            </label>
            <select
              value={race}
              onChange={(e) => setRace(e.target.value)}
              className="w-full px-4 py-2.5 text-sm bg-surface-2 border border-border rounded-sm text-foreground focus:outline-none focus:border-primary transition-colors appearance-none"
            >
              <option value="">Select...</option>
              {RACE_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>

          {/* Region / Country */}
          <div className="space-y-1.5">
            <label className="text-sm font-medium text-foreground">
              Region / Country{" "}
              <span className="text-muted-foreground font-normal">
                (optional)
              </span>
            </label>
            <div className="relative">
              <Globe
                size={15}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground/50"
              />
              <input
                type="text"
                value={region}
                onChange={(e) => setRegion(e.target.value)}
                placeholder="e.g. United States, London UK, Lagos Nigeria"
                className="w-full pl-9 pr-4 py-2.5 text-sm bg-surface-2 border border-border rounded-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary transition-colors"
              />
            </div>
          </div>
        </div>

        <p className="text-xs text-muted-foreground/60 text-center mt-4 mb-3">
          Your information is private and never shared without your permission.
        </p>

        <div className="flex gap-3">
          <Button variant="outline" onClick={onBack} className="flex-1">
            ← Back
          </Button>
          <Button variant="primary" onClick={handleContinue} className="flex-1">
            Continue →
          </Button>
        </div>
        <button
          type="button"
          onClick={handleSkip}
          className="w-full text-sm text-muted-foreground hover:text-foreground transition-colors py-2 mt-2 text-center"
        >
          Skip this step
        </button>
      </div>
    </div>
  );
}
