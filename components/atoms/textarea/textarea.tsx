"use client";

import { forwardRef } from "react";

interface TextareaProps {
  placeholder?: string;
  value?: string;
  disabled?: boolean;
  required?: boolean;
  name?: string;
  id?: string;
  rows?: number;
  maxLength?: number;
  error?: boolean;
  autoComplete?: string;
  onChange?: (event: React.ChangeEvent<HTMLTextAreaElement>) => void;
  onBlur?: (event: React.FocusEvent<HTMLTextAreaElement>) => void;
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  function Textarea(
    {
      placeholder,
      value,
      disabled = false,
      required = false,
      name,
      id,
      rows = 4,
      maxLength,
      error = false,
      autoComplete,
      onChange,
      onBlur,
    },
    ref,
  ): React.ReactElement {
    return (
      <textarea
        ref={ref}
        className={[
          "w-full px-4 py-3 text-base leading-normal resize-y",
          "text-foreground bg-card border rounded-sm outline-none",
          "placeholder:text-muted-foreground",
          "transition-[border-color,box-shadow] duration-200 ease-in-out",
          "focus:border-primary focus:ring-1 focus:ring-primary",
          "disabled:opacity-50 disabled:cursor-not-allowed disabled:bg-muted",
          error
            ? "border-destructive focus:border-destructive focus:ring-destructive"
            : "border-input",
        ]
          .filter(Boolean)
          .join(" ")}
        placeholder={placeholder}
        value={value}
        disabled={disabled}
        required={required}
        name={name}
        id={id}
        rows={rows}
        maxLength={maxLength}
        autoComplete={autoComplete}
        onChange={onChange}
        onBlur={onBlur}
      />
    );
  },
);
