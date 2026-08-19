"use client";

import { Loader2 } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/atoms/button/button";
import { StepIndicator } from "./step-indicator";

export interface AccountData {
  notificationEmail: string;
}

interface StepAccountCreationProps {
  email: string;
  currentStep: number;
  totalSteps: number;
  onNext: (data: AccountData) => void;
  onBack: () => void;
  isSubmitting: boolean;
  submitError: string | null;
}

export function StepAccountCreation({
  email,
  currentStep,
  totalSteps,
  onNext,
  onBack,
  isSubmitting,
  submitError,
}: StepAccountCreationProps) {
  const [notificationEmail, setNotificationEmail] = useState(email);
  const [errors, setErrors] = useState<{
    notificationEmail?: string;
  }>({});

  const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
    notificationEmail.trim(),
  );
  const canContinue = emailValid && !isSubmitting;

  function validate() {
    const next: typeof errors = {};
    if (!notificationEmail.trim())
      next.notificationEmail = "Email is required.";
    else if (!emailValid)
      next.notificationEmail = "Please enter a valid email address.";
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  function handleNext() {
    if (!validate()) return;
    onNext({
      notificationEmail: notificationEmail.trim(),
    });
  }

  return (
    <div className="min-h-screen bg-background flex items-start justify-center py-12 px-6">
      <div className="max-w-md w-full">
        <StepIndicator currentStep={currentStep} totalSteps={totalSteps} />

        <h1 className="text-2xl font-bold bg-gradient-to-r from-primary to-foreground bg-clip-text text-transparent mb-1">
          Almost there
        </h1>
        <p className="text-sm text-muted-foreground mb-8">
          One last thing before we find your matches.
        </p>

        <div className="bg-surface border border-border rounded-xl p-6 sm:p-8 space-y-5">
          {/* Email — where to send matches */}
          <div className="space-y-1.5">
            <label className="text-sm font-medium text-foreground">
              Where should we send your matches?
            </label>
            <input
              type="email"
              value={notificationEmail}
              onChange={(e) => setNotificationEmail(e.target.value)}
              autoComplete="email"
              autoFocus
              className="w-full px-4 py-2.5 text-sm bg-surface-2 border border-border rounded-sm text-foreground focus:outline-none focus:border-primary transition-colors"
            />
            {errors.notificationEmail && (
              <p className="text-xs text-destructive">
                {errors.notificationEmail}
              </p>
            )}
            <p className="text-xs text-muted-foreground">
              You can use a different email than the one you registered with.
            </p>
          </div>
        </div>

        {submitError && (
          <div className="mt-4 bg-destructive/10 border border-destructive/20 rounded-lg px-4 py-3 text-sm text-destructive">
            {submitError}
          </div>
        )}

        <div className="flex gap-3 mt-6">
          <Button
            type="button"
            variant="outline"
            size="lg"
            onClick={onBack}
            disabled={isSubmitting}
            className="flex-1"
          >
            ← Back
          </Button>
          <Button
            type="button"
            variant="primary"
            size="lg"
            onClick={handleNext}
            disabled={!canContinue}
            className="flex-1 flex items-center justify-center gap-2"
          >
            {isSubmitting ? (
              <>
                <Loader2 size={15} className="animate-spin" />
                Finishing…
              </>
            ) : (
              "Get my matches →"
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}
