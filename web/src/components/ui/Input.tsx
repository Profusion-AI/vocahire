import React, { useId } from 'react';
import Spinner from './Spinner'; // Assuming Spinner component exists

// You might need to install heroicons if not already: npm install @heroicons/react
// Or replace with your own icon components
import { ExclamationCircleIcon } from '@heroicons/react/24/solid';

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement | HTMLTextAreaElement> {
  label: string;
  error?: string | null;
  isLoading?: boolean;
  as?: 'input' | 'textarea'; // To handle both input and textarea
}

const Input: React.FC<InputProps> = ({
  id,
  label,
  value,
  onChange,
  type = 'text',
  error = null,
  disabled = false,
  readOnly = false,
  isLoading = false,
  placeholder,
  className = '',
  as = 'input', // Default to input
  ...props
}) => {
  const generatedId = useId();
  const inputId = id || generatedId;
  const errorId = error ? `${inputId}-error` : undefined;

  const baseClasses = `
    block w-full rounded-md shadow-sm text-sm
    border border-gray-300 
    focus:outline-none focus:ring-1 transition-all duration-200 ease-out
    px-3 py-2 
  `;

  const stateClasses = `
    ${disabled ? 'bg-gray-100 text-gray-500 cursor-not-allowed' : ''}
    ${readOnly ? 'bg-gray-50 cursor-default' : ''}
    ${!disabled && !readOnly ? 'hover:border-primary-400' : ''}
    ${error ? 'border-error-500 focus:border-error-500 focus:ring-error-500' : 'focus:border-primary-500 focus:ring-primary-500'}
    ${isLoading ? 'pr-10' : ''} // Add padding for spinner/icon
    ${error && !isLoading ? 'pr-10' : ''} // Add padding for error icon
  `;

  const InputComponent = as === 'textarea' ? 'textarea' : 'input';

  return (
    <div className={`group relative ${className}`}>
      <label
        htmlFor={inputId}
        className="block text-sm font-medium text-gray-700 mb-1"
      >
        {label}
      </label>
      <div className="relative">
        <InputComponent
          id={inputId}
          type={as === 'input' ? type : undefined} // Only apply type to input
          value={value}
          onChange={onChange}
          disabled={disabled}
          readOnly={readOnly}
          placeholder={placeholder}
          aria-invalid={!!error}
          aria-describedby={errorId}
          aria-busy={isLoading}
          className={`${baseClasses} ${stateClasses}`}
          rows={as === 'textarea' ? 4 : undefined} // Default rows for textarea
          {...props}
        />
        {isLoading && (
          <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none">
            <Spinner size="sm" />
          </div>
        )}
        {error && !isLoading && (
          <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none">
            <ExclamationCircleIcon className="h-5 w-5 text-error-500" aria-hidden="true" />
          </div>
        )}
      </div>
      {error && (
        <p id={errorId} className="mt-1 text-sm text-error-600 transition-opacity duration-200">
          {error}
        </p>
      )}
    </div>
  );
};

export default Input;