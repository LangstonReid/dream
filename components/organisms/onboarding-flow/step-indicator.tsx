"use client";

interface StepIndicatorProps {
  currentStep: 1 | 2 | 3 | 4;
  totalSteps?: number;
}

export function StepIndicator({ currentStep, totalSteps = 4 }: StepIndicatorProps) {
  return (
    <div className="mb-8">
      <p className="text-xs font-semibold text-muted-foreground uppercase tracking-widest mb-3">
        Step {currentStep} of {totalSteps}
      </p>
      <div className="flex gap-1.5">
        {Array.from({ length: totalSteps }, (_, i) => i + 1).map((step) => (
          <div
            key={step}
            className={[
              "h-1 flex-1 rounded-full transition-all duration-300",
              step <= currentStep ? "bg-primary" : "bg-black/10",
            ].join(" ")}
          />
        ))}
      </div>
    </div>
  );
}
