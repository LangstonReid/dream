"use client";

import { useState } from "react";

import { Button } from "@/components/atoms/button/button";
import { WhitelabelHeader } from "@/components/atoms/whitelabel-header/whitelabel-header";

export interface EntryData {
  firstName: string;
  lastName: string;
  phone: string;
}

interface StepEntryProps {
  eventName: string;
  logoUrl?: string | null;
  pathType: "invited" | "public";
  initialFirstName?: string;
  onNext: (data: EntryData) => void;
  onboardingHeadline?: string | null;
}

export function StepEntry({
  eventName,
  logoUrl,
  pathType,
  initialFirstName = "",
  onNext,
  onboardingHeadline,
}: StepEntryProps) {
  const [firstName, setFirstName] = useState(initialFirstName);
  const [lastName, setLastName] = useState("");
  const [phone, setPhone] = useState("");
  const [errors, setErrors] = useState<{
    firstName?: string;
    lastName?: string;
    phone?: string;
  }>({});

  const canContinue =
    firstName.trim().length >= 1 &&
    lastName.trim().length >= 1 &&
    /^[+\d\s()-]+$/.test(phone.trim()) &&
    phone.trim().replace(/\D/g, "").length >= 5;

  function validate(): boolean {
    const next: typeof errors = {};
    if (!firstName.trim()) next.firstName = "First name is required.";
    if (!lastName.trim()) next.lastName = "Last name is required.";
    if (!phone.trim()) next.phone = "Phone number is required.";
    else if (!/^[+\d\s()-]+$/.test(phone.trim()))
      next.phone = "Please enter a valid phone number.";
    else if (phone.trim().replace(/\D/g, "").length < 5)
      next.phone = "Phone number is too short.";
    else if (phone.trim().length > 40)
      next.phone = "Phone number seems too long.";
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  function handleNext() {
    if (!validate()) return;
    onNext({
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      phone: phone.trim(),
    });
  }

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <WhitelabelHeader
        logoUrl={logoUrl}
        eventName={eventName}
        className="bg-background border-b border-border/60"
      />

      <div className="flex-1 flex items-center justify-center px-6 py-12">
        <div className="max-w-md w-full space-y-8">
          {/* Event name */}
          <div className="text-center">
            <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground/70 mb-2">
              {pathType === "invited" ? "You're invited" : "Join the room"}
            </p>
            <h1 className="text-3xl font-black tracking-tight text-foreground leading-tight mb-4">
              {eventName}
            </h1>
            <p className="text-base text-muted-foreground leading-relaxed">
              {onboardingHeadline ||
                "Tell us your Dreams. Someone in this room can make them real."}
            </p>
          </div>

          {/* Fields */}
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <input
                  type="text"
                  value={firstName}
                  onChange={(e) => {
                    setFirstName(e.target.value);
                    setErrors((p) => ({ ...p, firstName: undefined }));
                  }}
                  placeholder="First name"
                  autoFocus
                  autoComplete="given-name"
                  className="w-full px-4 py-3 text-base border border-border rounded-sm bg-surface-2 text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary/50 transition-colors"
                />
                {errors.firstName && (
                  <p className="text-xs text-destructive">{errors.firstName}</p>
                )}
              </div>
              <div className="space-y-1">
                <input
                  type="text"
                  value={lastName}
                  onChange={(e) => {
                    setLastName(e.target.value);
                    setErrors((p) => ({ ...p, lastName: undefined }));
                  }}
                  placeholder="Last name"
                  autoComplete="family-name"
                  className="w-full px-4 py-3 text-base border border-border rounded-sm bg-surface-2 text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary/50 transition-colors"
                />
                {errors.lastName && (
                  <p className="text-xs text-destructive">{errors.lastName}</p>
                )}
              </div>
            </div>

            <div className="space-y-1">
              <input
                type="tel"
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value);
                  setErrors((p) => ({ ...p, phone: undefined }));
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && canContinue) handleNext();
                }}
                placeholder="+1 415 555 0100"
                autoComplete="tel"
                className="w-full px-4 py-3 text-base border border-border rounded-sm bg-surface-2 text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary/50 transition-colors"
              />
              {errors.phone && (
                <p className="text-xs text-destructive">{errors.phone}</p>
              )}
              <p className="text-xs text-muted-foreground/60 text-center">
                Required. Only revealed to people you match with.
              </p>
            </div>

            <Button
              type="button"
              variant="primary"
              size="lg"
              className="w-full"
              disabled={!canContinue}
              onClick={handleNext}
            >
              {pathType === "invited" ? "Get started" : `Join ${eventName}`}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
