import React, { useId } from 'react';

interface CheckboxProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label: string;
  error?: string | null;
  indeterminate?: boolean; // For indeterminate state
}

const Checkbox: React.FC<CheckboxProps> = ({
  id,
  label,
  checked = false,
  onChange,
  disabled = false,
  error = null,
  indeterminate = false,
  className = '',
  ...props
}) => {
  const generatedId = useId();
  const checkboxId = id || generatedId;
  const errorId = error ? `${checkboxId}-error` : undefined;

  // Ref for indeterminate state handling
  const inputRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    if (inputRef.current) {
      inputRef.current.indeterminate = indeterminate;
    }
  }, [indeterminate]);

  const baseInputClasses = `
    h-4 w-4 rounded border-gray-300 
    focus:ring-primary-500 focus:ring-offset-0 focus:ring-2
    transition duration-150 ease-in-out
  `;

  const stateClasses = `
    ${disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'}
    ${indeterminate ? 'text-primary-600' : 'text-primary-600'} 
    ${error ? 'border-error-500 focus:ring-error-500' : 'border-gray-300 focus:ring-primary-500'}
    ${disabled && checked ? 'bg-primary-400 border-primary-400' : ''}
    ${disabled && !checked ? 'bg-gray-100 border-gray-300' : ''}
  `;

  return (
    <div className={`relative flex items-start ${className}`}>
      <div className="flex h-5 items-center">
        <input
          ref={inputRef}
          id={checkboxId}
          name={checkboxId} // Use id as name if not provided
          type="checkbox"
          checked={checked}
          onChange={onChange}
          disabled={disabled}
          aria-invalid={!!error}
          aria-describedby={errorId}
          className={`${baseInputClasses} ${stateClasses}`}
          {...props}
        />
      </div>
      <div className="ml-3 text-sm">
        <label
          htmlFor={checkboxId}
          className={`font-medium ${disabled ? 'text-gray-500 cursor-not-allowed' : 'text-gray-700 cursor-pointer'} ${error ? 'text-error-700' : ''}`}
        >
          {label}
        </label>
        {error && (
          <p id={errorId} className="mt-1 text-sm text-error-600">
            {error}
          </p>
        )}
      </div>
    </div>
  );
};

export default Checkbox;