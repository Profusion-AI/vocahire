'use client'; // Required for using hooks like usePathname

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
<<<<<<< HEAD
=======
// NOTE: Next.js 15.3 introduces useLinkStatus for navigation loading state.
// However, it is not currently available in this project's Next.js type definitions.
// See: https://nextjs.org/docs/app/building-your-application/routing/linking-and-navigating#uselinkstatus
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf
import {
  HomeIcon,
  VideoCameraIcon,
  ChartBarIcon,
  Cog6ToothIcon,
  Bars3Icon,
  XMarkIcon,
} from '@heroicons/react/24/outline';
import { Transition } from '@headlessui/react';

interface NavItem {
  name: string;
  href: string;
  icon: React.ElementType;
}

const navigationItems: NavItem[] = [
  { name: 'Dashboard', href: '/dashboard', icon: HomeIcon },
  { name: 'Interview Studio', href: '/interview-studio', icon: VideoCameraIcon },
  { name: 'Analytics', href: '/analytics', icon: ChartBarIcon },
  { name: 'Settings', href: '/settings', icon: Cog6ToothIcon },
];

const MainNavigation: React.FC = () => {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isCurrent = (href: string) => {
    // Handle root path matching for dashboard specifically
    if (href === '/dashboard') {
      return pathname === '/' || pathname === '/dashboard';
    }
    return pathname?.startsWith(href);
  };

<<<<<<< HEAD
=======
  // NOTE: Next.js 15.3 introduces useLinkStatus for navigation loading state.
  // This project cannot use it yet due to missing type support.
  // See: https://nextjs.org/docs/app/building-your-application/routing/linking-and-navigating#uselinkstatus
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf
  const renderNavLinks = (isMobile = false) => (
    navigationItems.map((item) => (
      <Link
        key={item.name}
        href={item.href}
        onClick={() => isMobile && setMobileMenuOpen(false)} // Close menu on mobile click
        className={`group flex items-center px-3 py-2 rounded-md text-sm font-medium transition-colors duration-150 ease-in-out ${
          isCurrent(item.href)
            ? 'bg-primary-100 text-primary-700'
            : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
        } ${isMobile ? 'text-base' : ''}`}
        aria-current={isCurrent(item.href) ? 'page' : undefined}
      >
        <item.icon
          className={`mr-3 h-5 w-5 flex-shrink-0 ${
            isCurrent(item.href) ? 'text-primary-600' : 'text-gray-400 group-hover:text-gray-500'
          }`}
          aria-hidden="true"
        />
        {item.name}
      </Link>
    ))
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <div className="hidden md:fixed md:inset-y-0 md:flex md:w-64 md:flex-col">
        <div className="flex min-h-0 flex-1 flex-col border-r border-gray-200 bg-white">
          <div className="flex flex-1 flex-col overflow-y-auto pt-5 pb-4">
            <div className="flex flex-shrink-0 items-center px-4">
              {/* Placeholder for Logo */}
              <span className="text-2xl font-bold text-primary-600">VocaHire</span>
            </div>
            <nav className="mt-5 flex-1 space-y-1 bg-white px-2">
              {renderNavLinks()}
            </nav>
          </div>
          {/* Optional: User profile section at the bottom */}
          {/* <div className="flex flex-shrink-0 border-t border-gray-200 p-4"> ... </div> */}
        </div>
      </div>

      {/* Mobile Header & Menu Button */}
      <div className="sticky top-0 z-10 flex h-16 flex-shrink-0 bg-white shadow md:hidden">
        <button
          type="button"
          className="border-r border-gray-200 px-4 text-gray-500 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-primary-500 md:hidden"
          onClick={() => setMobileMenuOpen(true)}
        >
          <span className="sr-only">Open sidebar</span>
          <Bars3Icon className="h-6 w-6" aria-hidden="true" />
        </button>
        <div className="flex flex-1 justify-between px-4">
          <div className="flex flex-1 items-center">
             {/* Placeholder for Logo on mobile */}
             <span className="text-xl font-bold text-primary-600">VocaHire</span>
          </div>
          {/* Optional: Mobile header actions */}
        </div>
      </div>

      {/* Mobile Menu */}
      <Transition.Root show={mobileMenuOpen} as={React.Fragment}>
        <div className="relative z-40 md:hidden" /* onClose={setMobileMenuOpen} */ >
          <Transition.Child
            as={React.Fragment}
            enter="transition-opacity ease-linear duration-300"
            enterFrom="opacity-0"
            enterTo="opacity-100"
            leave="transition-opacity ease-linear duration-300"
            leaveFrom="opacity-100"
            leaveTo="opacity-0"
          >
            <div className="fixed inset-0 bg-gray-600 bg-opacity-75" />
          </Transition.Child>

          <div className="fixed inset-0 z-40 flex">
            <Transition.Child
              as={React.Fragment}
              enter="transition ease-in-out duration-300 transform"
              enterFrom="-translate-x-full"
              enterTo="translate-x-0"
              leave="transition ease-in-out duration-300 transform"
              leaveFrom="translate-x-0"
              leaveTo="-translate-x-full"
            >
              <div className="relative flex w-full max-w-xs flex-1 flex-col bg-white pt-5 pb-4">
                <Transition.Child
                  as={React.Fragment}
                  enter="ease-in-out duration-300"
                  enterFrom="opacity-0"
                  enterTo="opacity-100"
                  leave="ease-in-out duration-300"
                  leaveFrom="opacity-100"
                  leaveTo="opacity-0"
                >
                  <div className="absolute top-0 right-0 -mr-12 pt-2">
                    <button
                      type="button"
                      className="ml-1 flex h-10 w-10 items-center justify-center rounded-full focus:outline-none focus:ring-2 focus:ring-inset focus:ring-white"
                      onClick={() => setMobileMenuOpen(false)}
                    >
                      <span className="sr-only">Close sidebar</span>
                      <XMarkIcon className="h-6 w-6 text-white" aria-hidden="true" />
                    </button>
                  </div>
                </Transition.Child>
                <div className="flex flex-shrink-0 items-center px-4">
                   {/* Placeholder for Logo */}
                   <span className="text-2xl font-bold text-primary-600">VocaHire</span>
                </div>
                <div className="mt-5 h-0 flex-1 overflow-y-auto">
                  <nav className="space-y-1 px-2">
                    {renderNavLinks(true)}
                  </nav>
                </div>
              </div>
            </Transition.Child>
            <div className="w-14 flex-shrink-0" aria-hidden="true">
              {/* Dummy element to force sidebar to shrink to fit close icon */}
            </div>
          </div>
        </div>
      </Transition.Root>
    </>
  );
};

export default MainNavigation;