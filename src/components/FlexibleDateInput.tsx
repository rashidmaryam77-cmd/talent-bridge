import React, { useEffect, useState } from 'react';

const YEAR_MONTH_REGEX = /^(19|20)\d{2}-(0[1-9]|1[0-2])$/;

interface FlexibleDateInputProps {
  id: string;
  value: string;
  onChange: (value: string) => void;
  className: string;
  disabled?: boolean;
  disabledDisplayValue?: string;
  defaultMode?: 'month' | 'text';
  placeholder?: string;
}

/**
 * Displays YYYY-MM values in a native month picker (e.g. "March 2023") while
 * preserving year-only ("2023") and full ("2023-03-15") dates in a text input
 * without blanking them out or inventing missing months/days.
 */
export const FlexibleDateInput: React.FC<FlexibleDateInputProps> = ({
  id,
  value,
  onChange,
  className,
  disabled = false,
  disabledDisplayValue,
  defaultMode = 'month',
  placeholder = 'YYYY or YYYY-MM',
}) => {
  const resolveMode = (val: string): 'month' | 'text' => {
    const trimmed = val.trim();
    if (!trimmed) return defaultMode;
    return YEAR_MONTH_REGEX.test(trimmed) ? 'month' : 'text';
  };

  const [mode, setMode] = useState<'month' | 'text'>(() => resolveMode(value));
  const [isFocused, setIsFocused] = useState(false);

  useEffect(() => {
    if (!isFocused) {
      setMode(resolveMode(value));
    }
  }, [value, isFocused, defaultMode]);

  if (disabled && disabledDisplayValue !== undefined) {
    return (
      <input
        id={id}
        type="text"
        value={disabledDisplayValue}
        disabled
        readOnly
        className={className}
      />
    );
  }

  return (
    <input
      id={id}
      type={mode}
      value={value}
      disabled={disabled}
      placeholder={mode === 'text' ? placeholder : undefined}
      onFocus={() => setIsFocused(true)}
      onBlur={() => {
        setIsFocused(false);
        setMode(resolveMode(value));
      }}
      onChange={(e) => onChange(e.target.value)}
      className={className}
    />
  );
};
