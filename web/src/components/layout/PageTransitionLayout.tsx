'use client'; // Required for framer-motion client-side components

import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { usePathname } from 'next/navigation';

interface PageTransitionLayoutProps {
  children: React.ReactNode;
}

const pageVariants = {
  initial: {
    opacity: 0,
    y: 20, // Start slightly lower
  },
  in: {
    opacity: 1,
    y: 0, // Move to final position
  },
  out: {
    opacity: 0,
    y: -20, // Move slightly up on exit
  },
};

// Using the easing specified in the design doc: cubic-bezier(0.33, 1, 0.68, 1)
const pageTransition = {
  type: 'tween', // Use tween for precise control over easing
  ease: [0.33, 1, 0.68, 1],
  duration: 0.3, // 300ms duration
};

const PageTransitionLayout: React.FC<PageTransitionLayoutProps> = ({ children }) => {
  const pathname = usePathname();
  // Check for reduced motion preference
  const prefersReducedMotion = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const motionProps = prefersReducedMotion
    ? { // Simplified transition for reduced motion
        initial: { opacity: 0 },
        animate: { opacity: 1 },
        exit: { opacity: 0 },
        transition: { duration: 0.05 }
      }
    : { // Full transition
        initial: "initial",
        animate: "in",
        exit: "out",
        variants: pageVariants,
        transition: pageTransition,
      };

  return (
    <AnimatePresence mode="wait">
      {/* Use pathname as key to trigger animation on route change */}
      <motion.div
        key={pathname}
        {...motionProps}
        className="flex-grow" // Ensure the motion div takes up available space
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
};

export default PageTransitionLayout;