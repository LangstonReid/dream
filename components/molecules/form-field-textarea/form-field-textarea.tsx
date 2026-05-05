import { forwardRef } from "react";

import { FormError } from "@/components/atoms/form-error/form-error";
import { Label } from "@/components/atoms/label/label";
import { Textarea } from "@/components/atoms/textarea/textarea";

interface FormFieldTextareaProps
  extends Omit<React.ComponentProps<typeof Textarea>, "error"> {
  label: string;
  className?: string;
  error?: string;
  hint?: string;
  currentLength?: number;
  maxLength?: number;
}

export const FormFieldTextarea = forwardRef<
  HTMLTextAreaElement,
  FormFieldTextareaProps
>(function FormFieldTextarea(
  { label, error, id, className, hint, currentLength, maxLength, ...props },
  ref,
): React.ReactElement {
  return (
    <div
      className={["flex flex-col mb-6 w-full", className]
        .filter(Boolean)
        .join(" ")}
    >
      <Label htmlFor={id}>{label}</Label>
      <Textarea
        ref={ref}
        id={id}
        error={!!error}
        maxLength={maxLength}
        {...props}
      />
      <div className="flex items-start justify-between mt-1.5">
        <FormError message={error} />
        {maxLength !== undefined && currentLength !== undefined && (
          <span
            className={[
              "text-[11px] ml-auto",
              currentLength > maxLength
                ? "text-destructive"
                : "text-muted-foreground",
            ].join(" ")}
          >
            {currentLength}/{maxLength}
          </span>
        )}
      </div>
      {hint && !error && (
        <span className="text-[11px] text-muted-foreground mt-1">{hint}</span>
      )}
    </div>
  );
});
