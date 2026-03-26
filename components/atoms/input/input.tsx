'use client';

import { forwardRef } from 'react';

interface InputProps {
  type?: 'text' | 'email' | 'password' | 'number' | 'tel' | 'url' | 'date';
  placeholder?: string;
  value?: string;
  disabled?: boolean;
  required?: boolean;
  name?: string;
  id?: string;
  error?: boolean;
  autoComplete?: string;
  spellCheck?: boolean;
  min?: number | string;
  max?: number | string;
  step?: number | string;
  onChange?: (event: React.ChangeEvent<HTMLInputElement>) => void;
  onBlur?: (event: React.FocusEvent<HTMLInputElement>) => void;
  onKeyDown?: (event: React.KeyboardEvent<HTMLInputElement>) => void;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  {
    type = 'text',
    placeholder,
    value,
    disabled = false,
    required = false,
    name,
    id,
    error = false,
    autoComplete,
    spellCheck,
    min,
    max,
    step,
    onChange,
    onBlur,
    onKeyDown,
  },
  ref
): React.ReactElement {
  return (
    <input
      ref={ref}
      className={[
        'w-full px-4 py-3 text-base leading-normal',
        'text-foreground bg-card border rounded-md outline-none',
        'placeholder:text-muted-foreground',
        'transition-[border-color,box-shadow] duration-200 ease-in-out',
        'focus:border-primary focus:ring-1 focus:ring-primary',
        'disabled:opacity-50 disabled:cursor-not-allowed disabled:bg-muted',
        error
          ? 'border-destructive focus:border-destructive focus:ring-destructive'
          : 'border-input',
      ]
        .filter(Boolean)
        .join(' ')}
      type={type}
      placeholder={placeholder}
      value={value}
      disabled={disabled}
      required={required}
      name={name}
      id={id}
      min={min}
      max={max}
      step={step}
      autoComplete={autoComplete}
      spellCheck={spellCheck}
      onChange={onChange}
      onBlur={onBlur}
      onKeyDown={onKeyDown}
    />
  );
});
