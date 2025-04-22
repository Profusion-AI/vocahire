import React, { Fragment } from 'react';
import { Listbox, Transition } from '@headlessui/react';
import { CheckIcon, ChevronUpDownIcon, ExclamationCircleIcon } from '@heroicons/react/24/solid';

interface SelectOption {
  value: string | number;
  label: string;
  disabled?: boolean;
}

interface SelectProps {
  label: string;
  options: SelectOption[];
  value: string | number | undefined;
  onChange: (value: string | number) => void;
  error?: string | null;
  disabled?: boolean;
  placeholder?: string;
  className?: string;
}

const Select: React.FC<SelectProps> = ({
  label,
  options,
  value,
  onChange,
  error = null,
  disabled = false,
  placeholder = 'Select an option',
  className = '',
}) => {
  const selectedOption = options.find(opt => opt.value === value);

  return (
    <div className={`w-full ${className}`}>
      <Listbox value={value} onChange={onChange} disabled={disabled}>
        {({ open }) => (
          <>
            <Listbox.Label className="block text-sm font-medium text-gray-700 mb-1">
              {label}
            </Listbox.Label>
            <div className="relative">
              <Listbox.Button
                className={`
                  relative w-full cursor-default rounded-md border bg-white py-2 pl-3 pr-10 text-left shadow-sm 
                  text-sm transition-colors duration-200 ease-out
                  ${disabled ? 'bg-gray-100 text-gray-500 cursor-not-allowed border-gray-300' : 'hover:border-primary-400 border-gray-300'}
                  ${error ? 'border-error-500 focus:border-error-500 focus:ring-error-500' : 'focus:border-primary-500 focus:ring-primary-500'}
                  focus:outline-none focus:ring-1 
                `}
                aria-invalid={!!error}
              >
                <span className={`block truncate ${selectedOption ? 'text-gray-900' : 'text-gray-500'}`}>
                  {selectedOption?.label || placeholder}
                </span>
                <span className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-2">
                  <ChevronUpDownIcon
                    className={`h-5 w-5 ${disabled ? 'text-gray-400' : 'text-gray-400 group-hover:text-gray-500'}`}
                    aria-hidden="true"
                  />
                  {error && !disabled && (
                     <ExclamationCircleIcon className="h-5 w-5 text-error-500 ml-1" aria-hidden="true" />
                  )}
                </span>
              </Listbox.Button>

              <Transition
                show={open}
                as={Fragment}
                leave="transition ease-in duration-100"
                leaveFrom="opacity-100"
                leaveTo="opacity-0"
              >
                <Listbox.Options className="absolute z-10 mt-1 max-h-60 w-full overflow-auto rounded-md bg-white py-1 text-base shadow-lg ring-1 ring-black ring-opacity-5 focus:outline-none sm:text-sm">
                  {options.map((option) => (
                    <Listbox.Option
                      key={option.value}
                      className={({ active, disabled: optionDisabled }) =>
                        `relative cursor-default select-none py-2 pl-10 pr-4 transition-colors duration-150 ${
                          optionDisabled ? 'text-gray-400 cursor-not-allowed' : 
                          active ? 'bg-primary-100 text-primary-900' : 'text-gray-900'
                        }`
                      }
                      value={option.value}
                      disabled={option.disabled}
                    >
                      {({ selected, active, disabled: optionDisabled }) => (
                        <>
                          <span
                            className={`block truncate ${
                              selected ? 'font-medium' : 'font-normal'
                            } ${optionDisabled ? 'text-gray-400' : ''}`}
                          >
                            {option.label}
                          </span>
                          {selected ? (
                            <span
                              className={`absolute inset-y-0 left-0 flex items-center pl-3 ${
                                active ? 'text-primary-600' : 'text-primary-600'
                              }`}
                            >
                              <CheckIcon className="h-5 w-5" aria-hidden="true" />
                            </span>
                          ) : null}
                        </>
                      )}
                    </Listbox.Option>
                  ))}
                </Listbox.Options>
              </Transition>
            </div>
            {error && (
              <p className="mt-1 text-sm text-error-600">
                {error}
              </p>
            )}
          </>
        )}
      </Listbox>
    </div>
  );
};

export default Select;