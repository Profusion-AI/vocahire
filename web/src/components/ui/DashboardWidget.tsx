<<<<<<< HEAD
=======
"use client";

>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf
import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import Spinner from './Spinner';
import {
  ChevronUpIcon,
  ChevronDownIcon,
  ArrowsPointingOutIcon,
  ArrowsPointingInIcon,
  FunnelIcon,
  CheckIcon,
<<<<<<< HEAD
  XMarkIcon,
=======
  // XMarkIcon, // Removed unused icon
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf
  ArrowPathIcon,
  ArrowUturnLeftIcon, // Added this icon
  ExclamationTriangleIcon,
  WindowIcon, // Placeholder for Minimize (using a generic icon for now)
<<<<<<< HEAD
  ComputerDesktopIcon // Placeholder for Restore (using a generic icon for now)
=======
  // ComputerDesktopIcon // Removed unused icon
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf
} from '@heroicons/react/24/outline'; // Using outline icons

type WidgetState = 'collapsed' | 'expanded' | 'loading' | 'filtering' | 'minimized';

<<<<<<< HEAD
interface DashboardWidgetProps {
=======
interface DashboardWidgetProps<TData = unknown> { // Make component generic
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf
  title: string;
  widgetId: string;
  initialState?: WidgetState;
  collapsedHeight?: string;
  expandedHeight?: string;
  minimizedDimensions?: { width: string; height: string };
<<<<<<< HEAD
  fetchData?: (filters?: Record<string, any>) => Promise<any>;
  renderContent: (data: any, state: WidgetState) => React.ReactNode;
  renderFilters?: (
    params: Record<string, any>,
    onChange: (key: string, value: any) => void
=======
  fetchData?: (filters?: Record<string, unknown>) => Promise<TData>; // Use generic for Promise
  renderContent: (data: TData, state: WidgetState) => React.ReactNode; // Use generic for data prop
  renderFilters?: (
    params: Record<string, unknown>,
    onChange: (key: string, value: unknown) => void
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf
  ) => React.ReactNode;
  refreshInterval?: number | null; // in milliseconds
  className?: string;
}

<<<<<<< HEAD
const DashboardWidget: React.FC<DashboardWidgetProps> = ({
  title,
  widgetId,
  initialState = 'collapsed',
  collapsedHeight = "80px", // Adjusted for header + padding
  expandedHeight = "320px",
  minimizedDimensions = { width: "60px", height: "48px" }, // Adjusted for header height
  fetchData,
  renderContent,
  renderFilters,
  refreshInterval = null,
  className = '',
}) => {
  const [state, setState] = useState<WidgetState>(initialState);
  const [previousState, setPreviousState] = useState<WidgetState>(initialState);
  const [data, setData] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filterParams, setFilterParams] = useState<Record<string, any>>({});
=======
const DashboardWidget = <TData = unknown>(props: DashboardWidgetProps<TData>) => {
  const {
    title,
    widgetId,
    initialState = 'collapsed',
    collapsedHeight = "80px",
    expandedHeight = "320px",
    minimizedDimensions = { width: "60px", height: "48px" },
    fetchData,
    renderContent,
    renderFilters,
    refreshInterval = null,
    className = '',
  } = props;
  const [state, setState] = useState<WidgetState>(initialState);
  const [previousState, setPreviousState] = useState<WidgetState>(initialState);
  const [data, setData] = useState<TData | null>(null); // Use generic for data state
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filterParams, setFilterParams] = useState<Record<string, unknown>>({}); // Use unknown for filter params
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf
  const [isMounted, setIsMounted] = useState(false); // To prevent initial fetch in loading state

  // Check for reduced motion preference
  const prefersReducedMotion = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const transitionProps = prefersReducedMotion
    ? { duration: 0.05 }
    : { duration: 0.3, ease: [0.33, 1, 0.68, 1] }; // Standard ease for content fade

  const layoutTransitionProps = prefersReducedMotion
    ? { type: "tween", duration: 0.05 } // Use tween for layout if reduced motion
    : { type: "spring", stiffness: 300, damping: 30 }; // Spring physics for layout

<<<<<<< HEAD
  const loadData = useCallback(async (filters?: Record<string, any>) => {
=======
  const loadData = useCallback(async (filters?: Record<string, unknown>) => { // Use unknown for filters
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf
    if (!fetchData) return;

    setIsLoading(true);
    setError(null);
    // Keep track of the state before loading
    if (state !== 'loading') {
        setPreviousState(state);
    }
    setState('loading'); // Set state to loading

    try {
      const result = await fetchData(filters || filterParams);
      setData(result);
      // Restore previous state or default to expanded if loaded successfully
      setState(previousState === 'loading' ? 'expanded' : previousState);
<<<<<<< HEAD
    } catch (err: any) {
      console.error(`Error loading widget data (${widgetId}):`, err);
      setError(err.message || 'Failed to load data');
=======
    } catch (err: unknown) { // Use unknown for caught error
      console.error(`Error loading widget data (${widgetId}):`, err);
      setError(err instanceof Error ? err.message : 'Failed to load data');
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf
      // Restore previous state on error
       setState(previousState === 'loading' ? 'collapsed' : previousState);
    } finally {
      setIsLoading(false);
    }
  }, [fetchData, filterParams, widgetId, state, previousState]); // Include state dependencies

  // Initial data load and refresh interval
  useEffect(() => {
    setIsMounted(true); // Component is now mounted
    if (initialState !== 'loading' && fetchData) { // Avoid initial load if starting in loading, ensure fetchData exists
        loadData();
    }

    let intervalId: NodeJS.Timeout | null = null;
    if (refreshInterval && fetchData && ['collapsed', 'expanded'].includes(state)) {
      intervalId = setInterval(() => {
        loadData(); // Refresh data
      }, refreshInterval);
    }

    return () => {
      if (intervalId) clearInterval(intervalId);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshInterval, fetchData]); // Run only on mount and when interval/fetchData changes

   // Trigger loadData when state changes to expanded/collapsed and data is needed
   useEffect(() => {
    if (isMounted && (state === 'expanded' || state === 'collapsed') && !data && !isLoading && !error && fetchData) {
        loadData();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
   }, [state, isMounted, data, isLoading, error, fetchData]); // Add dependencies


<<<<<<< HEAD
  const handleFilterChange = (key: string, value: any) => {
=======
  const handleFilterChange = (key: string, value: unknown) => { // Change 'any' to 'unknown'
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf
    setFilterParams(prev => ({ ...prev, [key]: value }));
  };

  const applyFilters = async () => {
    await loadData(filterParams);
    // State is handled within loadData, will return to previous non-loading state
  };

  const resetFilters = () => {
    setFilterParams({});
    setState('expanded'); // Go back to expanded view after resetting
  };

  const handleSetState = (newState: WidgetState) => {
    if (state !== 'loading') { // Don't overwrite previous state if already loading
        setPreviousState(state);
    }
    setState(newState);
  }

  // Render header with appropriate controls based on current state
  const renderHeader = () => (
    <motion.div
      layout // Enable layout animation for the header itself
      transition={layoutTransitionProps} // Apply layout transition physics/timing
      className={`widget-header flex items-center justify-between p-3 bg-white border-b border-gray-200 ${state === 'minimized' ? 'rounded-md' : 'rounded-t-md'}`}
    >
      {state !== 'minimized' ? (
        <h3 className="font-medium text-gray-900 truncate text-sm" id={`widget-title-${widgetId}`}>{title}</h3>
      ) : (
        // Render icon when minimized
         <WindowIcon className="h-5 w-5 text-gray-500" aria-label={title} />
      )}

      <div className="flex items-center space-x-1">
        {/* Loading Indicator */}
         {isLoading && state !== 'loading' && <Spinner size="sm" className="text-primary-600" />}

        {/* Refresh Button */}
        {fetchData && !isLoading && ['expanded', 'collapsed', 'filtering'].includes(state) && ( // Show refresh unless loading
             <button
                className="text-gray-400 hover:text-primary-600 p-1 rounded-full focus:outline-none focus:ring-1 focus:ring-primary-500 focus:ring-offset-1"
                onClick={() => loadData(filterParams)} // Pass current filters on manual refresh
                aria-label="Refresh data"
            >
                <ArrowPathIcon className="h-4 w-4" />
            </button>
        )}

        {/* Filter Controls */}
        {renderFilters && state === 'expanded' && (
          <button
            className="text-gray-400 hover:text-primary-600 p-1 rounded-full focus:outline-none focus:ring-1 focus:ring-primary-500 focus:ring-offset-1"
            onClick={() => handleSetState('filtering')}
            aria-label="Filter data"
          >
            <FunnelIcon className="h-4 w-4" />
          </button>
        )}
        {state === 'filtering' && (
          <>
            <button
              className="text-green-500 hover:text-green-700 p-1 rounded-full focus:outline-none focus:ring-1 focus:ring-green-500 focus:ring-offset-1"
              onClick={applyFilters}
              aria-label="Apply filters"
            >
              <CheckIcon className="h-4 w-4" />
            </button>
            <button
              className="text-gray-400 hover:text-gray-600 p-1 rounded-full focus:outline-none focus:ring-1 focus:ring-gray-500 focus:ring-offset-1"
              onClick={resetFilters} // Reset goes back to expanded
              aria-label="Cancel filters"
            >
              <ArrowUturnLeftIcon className="h-4 w-4" /> {/* Changed to Cancel icon */}
            </button>
          </>
        )}

        {/* State Toggles */}
        {(state === 'expanded' || state === 'filtering') && ( // Collapse from expanded or filtering
          <button
            className="text-gray-400 hover:text-gray-600 p-1 rounded-full focus:outline-none focus:ring-1 focus:ring-gray-500 focus:ring-offset-1"
            onClick={() => handleSetState('collapsed')}
            aria-label="Collapse widget"
          >
            <ChevronUpIcon className="h-4 w-4" />
          </button>
        )}
        {state === 'collapsed' && (
          <>
            <button
              className="text-gray-400 hover:text-primary-600 p-1 rounded-full focus:outline-none focus:ring-1 focus:ring-primary-500 focus:ring-offset-1"
              onClick={() => handleSetState('expanded')}
              aria-label="Expand widget"
            >
              <ChevronDownIcon className="h-4 w-4" />
            </button>
            <button
              className="text-gray-400 hover:text-gray-600 p-1 rounded-full focus:outline-none focus:ring-1 focus:ring-gray-500 focus:ring-offset-1"
              onClick={() => handleSetState('minimized')}
              aria-label="Minimize widget"
            >
               <ArrowsPointingInIcon className="h-4 w-4" />
            </button>
          </>
        )}
        {state === 'minimized' && (
          <button
            className="text-gray-400 hover:text-gray-600 p-1 rounded-full focus:outline-none focus:ring-1 focus:ring-gray-500 focus:ring-offset-1"
            onClick={() => handleSetState('collapsed')} // Restore goes to collapsed first
            aria-label={`Restore ${title} widget`}
          >
             <ArrowsPointingOutIcon className="h-4 w-4" />
          </button>
        )}
      </div>
    </motion.div>
  );

  // Main render
  return (
    <motion.div
      layout // Enable layout animation for the main container
      transition={layoutTransitionProps} // Apply layout transition physics/timing
      className={`dashboard-widget bg-white rounded-md shadow-md overflow-hidden ${className}`}
      style={{ // Directly apply height based on state for animation
        height: state === 'minimized'
          ? minimizedDimensions.height
          : state === 'collapsed'
            ? collapsedHeight
            : expandedHeight, // Use expandedHeight for 'expanded' and 'filtering'
        width: state === 'minimized' ? minimizedDimensions.width : '100%',
      }}
      role="region"
      aria-labelledby={`widget-title-${widgetId}`}
    >
      {renderHeader()}

      <div className="widget-content-wrapper overflow-hidden h-full"> {/* Let content fill remaining space */}
        <AnimatePresence mode="wait">
          {state !== 'minimized' && state !== 'collapsed' && ( // Only render body content if expanded or filtering
            <motion.div
              key={`widget-body-${state}-${isLoading}-${!!error}`} // Key includes state, loading, and error status
              initial={{ opacity: 0, height: 0 }} // Start hidden and with zero height
              animate={{ opacity: 1, height: 'auto' }} // Animate to full height and visible
              exit={{ opacity: 0, height: 0 }} // Animate out to zero height and hidden
              transition={transitionProps} // Use standard fade/slide transition
              className="widget-body p-4 overflow-auto" // Allow internal scrolling if needed
            >
              {state === 'loading' ? (
                <div className="flex flex-col items-center justify-center h-full text-center">
                  <Spinner size="md" className="text-primary-600 mb-3" />
                  <p className="text-gray-500 text-sm">Loading...</p>
                </div>
              ) : error ? (
                <div className="flex flex-col items-center justify-center h-full text-center">
                  <ExclamationTriangleIcon className="h-8 w-8 text-error-500 mb-3" />
                  <p className="text-error-600 text-sm mb-2">Error loading data</p>
                  <p className="text-gray-500 text-xs mb-3">{error}</p>
                  <button
                    className="text-primary-600 hover:text-primary-800 font-medium text-sm"
                    onClick={() => loadData(filterParams)} // Retry with current filters
                  >
                    Retry
                  </button>
                </div>
              ) : state === 'filtering' && renderFilters ? (
                <div className="filter-container">
                  {renderFilters(filterParams, handleFilterChange)}
                </div>
              ) : data ? (
                 renderContent(data, state) // Pass state to renderContent
              ) : (
                 // Only show "No data" if not loading and no error
                 !isLoading && !error && (
                    <div className="flex items-center justify-center h-full">
                        <p className="text-gray-500 text-sm">No data available</p>
                    </div>
                 )
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
};

export default DashboardWidget;