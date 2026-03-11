'use client';

import { forwardRef } from 'react';

import styles from './input.module.css';

interface InputProps {
  type?: 'text' | 'email' | 'password' | 'number' | 'tel' | 'url';
  placeholder?: string;
  value?: string;
  disabled?: boolean;
  required?: boolean;
  name?: string;
  id?: string;
  error?: boolean;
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
    onChange,
    onBlur,
    onKeyDown,
  },
  ref
): React.ReactElement {
  const classNames = [styles.input, error ? styles.error : ''].filter(Boolean).join(' ');

  return (
    <input
      ref={ref}
      className={classNames}
      type={type}
      placeholder={placeholder}
      value={value}
      disabled={disabled}
      required={required}
      name={name}
      id={id}
      onChange={onChange}
      onBlur={onBlur}
      onKeyDown={onKeyDown}
    />
  );
});
