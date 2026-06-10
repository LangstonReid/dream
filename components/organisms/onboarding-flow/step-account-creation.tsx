"use client";

import { Loader2 } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/atoms/button/button";
import { FormField } from "@/components/molecules/form-field/form-field";
import { StepIndicator } from "./step-indicator";

export interface AccountData {
  firstName: string;
  lastName: string;
  email: string;
  notificationEmail: string;
  phone: string;
}

interface StepAccountCreationProps {
  firstName: string;
  email: string;
  currentStep: number;
  totalSteps: number;
  onNext: (data: AccountData) => void;
  onBack: () => void;
  isSubmitting: boolean;
  submitError: string | null;
}

export function StepAccountCreation({
  firstName,
  email,
  currentStep,
  totalSteps,
  onNext,
  onBack,
  isSubmitting,
  submitError,
}: StepAccountCreationProps) {
  const [firstNameInput, setFirstNameInput] = useState(firstName);
  const [lastName, setLastName] = useState("");
  const [notificationEmail, setNotificationEmail] = useState(email);
  const [phone, setPhone] = useState("");
  const [errors, setErrors] = useState<{
    firstName?: string;
    lastName?: string;
    notificationEmail?: string;
    phone?: string;
  }>({});

  const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(notificationEmail.trim());
  const canContinue =
    firstNameInput.trim().length >= 1 &&
    lastName.trim().length >= 1 &&
    emailValid &&
    phone.trim().length >= 5 &&
    !isSubmitting;

  function validate() {
    const next: typeof errors = {};
    if (!firstNameInput.trim()) next.firstName = "First name is required.";
    if (!lastName.trim()) next.lastName = "Last name is required.";
    if (!notificationEmail.trim()) next.notificationEmail = "Email is required.";
    else if (!emailValid) next.notificationEmail = "Please enter a valid email address.";
    if (!phone.trim()) next.phone = "Phone number is required.";
    else if (phone.trim().length < 5)
      next.phone = "Please enter a valid phone number.";
    else if (phone.trim().length > 40)
      next.phone = "Phone number seems too long.";
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  function handleNext() {
    if (!validate()) return;
    onNext({
      firstName: firstNameInput.trim(),
      lastName: lastName.trim(),
      email,
      notificationEmail: notificationEmail.trim(),
      phone: phone.trim(),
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
          Just a couple more details so we can reach you.
        </p>

        <div className="bg-white border border-border rounded-2xl p-6 sm:p-8 space-y-5">
          {/* First name — editable */}
          <FormField
            label="First Name"
            placeholder="Daniel"
            value={firstNameInput}
            onChange={(e) => setFirstNameInput(e.target.value)}
            error={errors.firstName}
            autoComplete="given-name"
          />

          {/* Last name — required */}
          <FormField
            label="Last Name"
            placeholder="Smith"
            value={lastName}
            onChange={(e) => setLastName(e.target.value)}
            error={errors.lastName}
            autoComplete="family-name"
          />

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
              className="w-full px-4 py-2.5 text-sm bg-white border border-black/10 rounded-lg text-foreground focus:outline-none focus:border-primary transition-colors"
            />
            {errors.notificationEmail && (
              <p className="text-xs text-destructive">{errors.notificationEmail}</p>
            )}
            <p className="text-xs text-muted-foreground">
              You can use a different email than the one you registered with.
            </p>
          </div>

          {/* Phone — required */}
          <div>
            <FormField
              label="Phone"
              type="tel"
              placeholder="+1 415 555 0100"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              error={errors.phone}
              autoComplete="tel"
            />
            <p className="text-xs text-muted-foreground mt-1.5">
              Required — only revealed to people you match with.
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
