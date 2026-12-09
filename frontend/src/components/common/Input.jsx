import { forwardRef } from 'react';
import clsx from 'clsx';

const Input = forwardRef(function Input({
  label,
  error,
  hint,
  className,
  id,
  type = 'text',
  children,
  leftIcon,
  ...props
}, ref) {
  const inputId = id || label?.toLowerCase().replace(/\s+/g, '-');
  const fieldClassName = clsx('input', error && 'input-error', props.disabled && 'bg-secondary-50 cursor-not-allowed');
  const ariaDescribedBy = error ? `${inputId}-error` : hint ? `${inputId}-hint` : undefined;

  return (
    <div className={clsx('w-full', className)}>
      {label && (
        <label htmlFor={inputId} className="label">
          {label}
        </label>
      )}
      {type === 'select' ? (
        <select
          ref={ref}
          id={inputId}
          className={fieldClassName}
          aria-invalid={!!error}
          aria-describedby={ariaDescribedBy}
          {...props}
        >
          {children}
        </select>
      ) : (
        <input
          ref={ref}
          id={inputId}
          type={type}
          className={fieldClassName}
          aria-invalid={!!error}
          aria-describedby={ariaDescribedBy}
          {...props}
        />
      )}
      {error && (
        <p id={`${inputId}-error`} className="mt-1.5 text-sm text-danger-600" role="alert">
          {error}
        </p>
      )}
      {hint && !error && (
        <p id={`${inputId}-hint`} className="mt-1.5 text-sm text-secondary-500">
          {hint}
        </p>
      )}
    </div>
  );
});

Input.displayName = 'Input';
export default Input;