import { forwardRef } from "react";
import { ChevronDown } from "lucide-react";

import { FormError } from "@/components/atoms/form-error/form-error";
import { Label } from "@/components/atoms/label/label";
import { Select } from "@/components/atoms/select/select";

interface FormFieldSelectProps
  extends Omit<React.ComponentProps<typeof Select>, "error"> {
  label: string;
  className?: string;
  error?: string;
}

export const FormFieldSelect = forwardRef<
  HTMLSelectElement,
  FormFieldSelectProps
>(function FormFieldSelect(
  { label, error, id, className, ...props },
  ref,
): React.ReactElement {
  return (
    <div
      className={["flex flex-col mb-6 w-full", className]
        .filter(Boolean)
        .join(" ")}
    >
      <Label htmlFor={id}>{label}</Label>
      {/* Wrap in relative div to add chevron icon */}
      <div className="relative">
        <Select ref={ref} id={id} error={!!error} {...props} />
        <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground">
          <ChevronDown size={16} />
        </span>
      </div>
      <FormError message={error} />
    </div>
  );
});
