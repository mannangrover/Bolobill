import { forwardRef } from 'react';

// Form primitives. Every control gets a real <label htmlFor>, a visible focus
// ring, and room for a hint + inline error that the control is described by.

const CONTROL =
  'mt-1.5 block w-full rounded-sm border border-line-2 bg-surface px-3 text-sm text-ink placeholder:text-ink-3 transition-colors focus-visible:border-accent focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-accent aria-[invalid=true]:border-bad disabled:cursor-not-allowed disabled:opacity-50';

export function Field({ id, label, hint, error, children, className = '' }) {
  return (
    <div className={className}>
      <label htmlFor={id} className="block text-sm font-medium text-ink">
        {label}
      </label>
      {children}
      {hint && !error && (
        <p id={`${id}-hint`} className="mt-1.5 text-xs text-ink-3">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} role="alert" className="mt-1.5 text-xs font-medium text-bad-text">
          {error}
        </p>
      )}
    </div>
  );
}

export const Input = forwardRef(function Input({ className = '', ...rest }, ref) {
  return <input ref={ref} className={`${CONTROL} h-10 ${className}`} {...rest} />;
});

export const Select = forwardRef(function Select({ className = '', children, ...rest }, ref) {
  return (
    <select ref={ref} className={`${CONTROL} h-10 ${className}`} {...rest}>
      {children}
    </select>
  );
});

export const Textarea = forwardRef(function Textarea({ className = '', rows = 3, ...rest }, ref) {
  return <textarea ref={ref} rows={rows} className={`${CONTROL} resize-none py-2 ${className}`} {...rest} />;
});
