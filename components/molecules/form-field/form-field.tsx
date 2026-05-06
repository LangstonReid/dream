import { forwardRef } from "react";

import { FormError } from "@/components/atoms/form-error/form-error";
import { Input } from "@/components/atoms/input/input";
import { Label } from "@/components/atoms/label/label";

interface FormFieldProps
  extends Omit<React.ComponentProps<typeof Input>, "error"> {
  label: string;
  className?: string;
  error?: string;
}

export const FormField = forwardRef<HTMLInputElement, FormFieldProps>(
  function FormField(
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
        <Input ref={ref} id={id} error={!!error} {...props} />
        <FormError message={error} />
      </div>
    );
  },
);
