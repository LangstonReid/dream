"use client";

import { useId } from "react";

import { FormError } from "@/components/atoms/form-error/form-error";
import { Label } from "@/components/atoms/label/label";
import { SearchableSelect } from "@/components/atoms/searchable-select/searchable-select";

interface SearchableOption {
  value: string;
  label: string;
}

interface FormFieldSearchableSelectProps {
  label: string;
  options: SearchableOption[];
  value?: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  placeholder?: string;
  searchPlaceholder?: string;
  emptyMessage?: string;
  error?: string;
  disabled?: boolean;
  className?: string;
  name?: string;
}

export function FormFieldSearchableSelect({
  label,
  options,
  value,
  onChange,
  onBlur,
  placeholder,
  searchPlaceholder,
  emptyMessage,
  error,
  disabled,
  className,
  name,
}: FormFieldSearchableSelectProps): React.ReactElement {
  const id = useId();
  return (
    <div
      className={["flex flex-col mb-6 w-full", className]
        .filter(Boolean)
        .join(" ")}
    >
      <Label htmlFor={id}>{label}</Label>
      <SearchableSelect
        id={id}
        name={name}
        options={options}
        value={value}
        onChange={onChange}
        onBlur={onBlur}
        placeholder={placeholder}
        searchPlaceholder={searchPlaceholder}
        emptyMessage={emptyMessage}
        disabled={disabled}
        error={!!error}
      />
      <FormError message={error} />
    </div>
  );
}
