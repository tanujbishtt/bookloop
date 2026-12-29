import type {
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from 'react';
import { useId } from 'react';

interface BaseFieldProps {
  label: string;
  hint?: string | undefined;
  error?: string | undefined;
}

const controlBase = [
  'w-full rounded-[var(--radius-md)] border bg-[#fbf9f4] px-3 py-2.5',
  'font-sans text-[1rem] text-ink placeholder:text-graphite/60',
  'transition-[border-color,box-shadow] duration-200 ease-out',
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
  'disabled:cursor-not-allowed disabled:bg-surface-soft disabled:opacity-75',
].join(' ');

function FieldWrapper({
  id,
  label,
  hint,
  error,
  children,
}: {
  id: string;
  label: string;
  hint?: string | undefined;
  error?: string | undefined;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="font-sans text-[0.875rem] font-semibold text-ink">
        {label}
      </label>
      {children}
      {hint && !error ? (
        <p id={`${id}-hint`} className="font-sans text-[0.8125rem] text-graphite">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p
          id={`${id}-error`}
          role="alert"
          className="font-sans text-[0.8125rem] font-semibold text-error"
        >
          {error}
        </p>
      ) : null}
    </div>
  );
}

export interface InputProps extends InputHTMLAttributes<HTMLInputElement>, BaseFieldProps {}

export function Input({ label, hint, error, id, className = '', ...props }: InputProps) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const describedBy = error ? `${fieldId}-error` : hint ? `${fieldId}-hint` : undefined;

  return (
    <FieldWrapper id={fieldId} label={label} hint={hint} error={error}>
      <input
        id={fieldId}
        aria-invalid={Boolean(error)}
        aria-describedby={describedBy}
        className={`${controlBase} ${error ? 'border-error' : 'border-graphite/60'} ${className}`}
        {...props}
      />
    </FieldWrapper>
  );
}

export interface TextareaProps
  extends TextareaHTMLAttributes<HTMLTextAreaElement>, BaseFieldProps {}

export function Textarea({
  label,
  hint,
  error,
  id,
  rows = 3,
  className = '',
  ...props
}: TextareaProps) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const describedBy = error ? `${fieldId}-error` : hint ? `${fieldId}-hint` : undefined;

  return (
    <FieldWrapper id={fieldId} label={label} hint={hint} error={error}>
      <textarea
        id={fieldId}
        rows={rows}
        aria-invalid={Boolean(error)}
        aria-describedby={describedBy}
        className={`${controlBase} resize-y ${error ? 'border-error' : 'border-graphite/60'} ${className}`}
        {...props}
      />
    </FieldWrapper>
  );
}

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement>, BaseFieldProps {
  children: ReactNode;
}

export function Select({
  label,
  hint,
  error,
  id,
  className = '',
  children,
  ...props
}: SelectProps) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const describedBy = error ? `${fieldId}-error` : hint ? `${fieldId}-hint` : undefined;

  return (
    <FieldWrapper id={fieldId} label={label} hint={hint} error={error}>
      <select
        id={fieldId}
        aria-invalid={Boolean(error)}
        aria-describedby={describedBy}
        className={`${controlBase} cursor-pointer ${error ? 'border-error' : 'border-graphite/60'} ${className}`}
        {...props}
      >
        {children}
      </select>
    </FieldWrapper>
  );
}
