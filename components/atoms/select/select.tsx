"use client";

import { forwardRef } from "react";

interface SelectOption {
  value: string;
  label: string;
}

interface SelectProps {
  options: SelectOption[];
  placeholder?: string;
  value?: string;
  disabled?: boolean;
  required?: boolean;
  name?: string;
  id?: string;
  error?: boolean;
  onChange?: (event: React.ChangeEvent<HTMLSelectElement>) => void;
  onBlur?: (event: React.FocusEvent<HTMLSelectElement>) => void;
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(
  function Select(
    {
      options,
      placeholder = "Select…",
      value,
      disabled = false,
      required = false,
      name,
      id,
      error = false,
      onChange,
      onBlur,
    },
    ref,
  ): React.ReactElement {
    return (
      <select
        ref={ref}
        className={[
          "w-full px-4 py-3 text-base leading-normal appearance-none",
          "text-foreground bg-card border rounded-md outline-none",
          "transition-[border-color,box-shadow] duration-200 ease-in-out",
          "focus:border-primary focus:ring-1 focus:ring-primary",
          "disabled:opacity-50 disabled:cursor-not-allowed disabled:bg-muted",
          "cursor-pointer",
          !value ? "text-muted-foreground" : "",
          error
            ? "border-destructive focus:border-destructive focus:ring-destructive"
            : "border-input",
        ]
          .filter(Boolean)
          .join(" ")}
        value={value}
        disabled={disabled}
        required={required}
        name={name}
        id={id}
        onChange={onChange}
        onBlur={onBlur}
      >
        <option value="" disabled>
          {placeholder}
        </option>
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
    );
  },
);
