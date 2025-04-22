import React from 'react';
import Spinner from './Spinner'; // Import the Spinner component

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'tertiary';
  size?: 'sm' | 'md' | 'lg';
  isLoading?: boolean;
  children: React.ReactNode;
}

const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  isLoading = false,
  disabled = false,
  children,
  className = '',
  ...props
}) => {
  // Base classes for all button variants
  const baseClasses = "relative rounded-md font-medium focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2 transition-all duration-200 ease-out disabled:opacity-50 disabled:cursor-not-allowed disabled:pointer-events-none";

  // Size classes
  const sizeClasses = {
    sm: "py-1 px-3 text-sm",
    md: "py-2 px-4 text-base",
    lg: "py-3 px-5 text-lg"
  };

  // Variant specific classes (default, hover, active states)
  const variantClasses = {
    primary: "bg-primary-600 hover:bg-primary-500 active:bg-primary-700 active:scale-[0.98] text-white",
    secondary: "bg-white hover:bg-gray-50 active:bg-gray-100 active:scale-[0.98] text-primary-600 border border-primary-600",
    tertiary: "bg-transparent hover:bg-gray-50 active:bg-gray-100 active:scale-[0.98] text-primary-600"
  };

  // Loading state classes
  const loadingClasses = isLoading ? "cursor-wait" : "";

  const finalDisabled = disabled || isLoading;

  return (
    <button
      className={`${baseClasses} ${sizeClasses[size]} ${variantClasses[variant]} ${loadingClasses} ${className}`}
      disabled={finalDisabled}
      aria-disabled={finalDisabled}
      aria-busy={isLoading}
      {...props}
    >
      {isLoading && (
        <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
          <Spinner size={size === 'lg' ? 'md' : 'sm'} />
        </span>
      )}
      <span className={isLoading ? "opacity-0" : "opacity-100"}>{children}</span>
    </button>
  );
};

export default Button;