import React from 'react';
import { render, screen, act } from '@testing-library/react';
import '@testing-library/jest-dom';
import PerformanceChart from '@/components/feedback/PerformanceChart';
import { FeedbackScore } from '@/types/feedback';

// Mock timers for animation testing
jest.useFakeTimers();

describe('PerformanceChart Component', () => {
  // Default props for testing
  const defaultProps = {
    overall: {
      score: 85,
      label: 'Excellent',
      description: 'Your overall performance was excellent.'
    } as FeedbackScore,
    content: {
      score: 75,
      label: 'Good',
      description: 'Your content was well structured.'
    } as FeedbackScore,
    delivery: {
      score: 65,
      label: 'Good',
      description: 'Your delivery was clear and effective.'
    } as FeedbackScore,
    confidence: {
      score: 70,
      label: 'Good',
      description: 'You displayed good confidence.'
    } as FeedbackScore
  };

  afterEach(() => {
    // Clear all timers after each test
    jest.clearAllTimers();
  });

  test('renders with correct title and all metrics', () => {
    render(<PerformanceChart {...defaultProps} />);
    
    // Check title is rendered
    expect(screen.getByText('Performance Metrics')).toBeInTheDocument();
    
    // Check all metric labels and scores are rendered
    expect(screen.getByText('Overall')).toBeInTheDocument();
    expect(screen.getByText('85%')).toBeInTheDocument();
    
    expect(screen.getByText('Content')).toBeInTheDocument();
    expect(screen.getByText('75%')).toBeInTheDocument();
    
    expect(screen.getByText('Delivery')).toBeInTheDocument();
    expect(screen.getByText('65%')).toBeInTheDocument();
    
    expect(screen.getByText('Confidence')).toBeInTheDocument();
    expect(screen.getByText('70%')).toBeInTheDocument();
  });

  test('applies correct styling to performance bars', () => {
    render(<PerformanceChart {...defaultProps} />);
    
    // Check container styling
    const container = screen.getByTestId('performance-chart');
    expect(container).toHaveClass('bg-white');
    expect(container).toHaveClass('rounded-lg');
    expect(container).toHaveClass('shadow-md');
    
    // Check all bar backgrounds
    const barBackgrounds = container.querySelectorAll('.bg-gray-200');
    expect(barBackgrounds.length).toBe(4); // One for each metric
    
    // Check bar colors - each should have a different color class
    const performanceBars = container.querySelectorAll('.performance-bar');
    
    expect(performanceBars[0]).toHaveClass('bg-primary-600'); // Overall
    expect(performanceBars[1]).toHaveClass('bg-success-500'); // Content
    expect(performanceBars[2]).toHaveClass('bg-warning-500'); // Delivery
    expect(performanceBars[3]).toHaveClass('bg-primary-400'); // Confidence
  });

  test('sets initial bar widths to 0% before animation', () => {
    render(<PerformanceChart {...defaultProps} />);
    
    const performanceBars = screen.getAllByTestId('performance-chart')
      .flatMap(el => Array.from(el.querySelectorAll('.performance-bar')));
    
    // Before animation, all bars should be at 0% width
    performanceBars.forEach(bar => {
      expect(bar).toHaveStyle('width: 0%');
    });
  });

  test('animates bars to correct widths based on scores', () => {
    render(<PerformanceChart {...defaultProps} />);
    
    const performanceBars = Array.from(
      screen.getByTestId('performance-chart').querySelectorAll('.performance-bar')
    );
    
    // First bar (Overall) should animate after first timeout
    act(() => {
      jest.advanceTimersByTime(100);
    });
    expect(performanceBars[0]).toHaveStyle('width: 85%');
    expect(performanceBars[1]).toHaveStyle('width: 0%'); // Not animated yet
    
    // Second bar (Content) should animate after second timeout
    act(() => {
      jest.advanceTimersByTime(100);
    });
    expect(performanceBars[1]).toHaveStyle('width: 75%');
    expect(performanceBars[2]).toHaveStyle('width: 0%'); // Not animated yet
    
    // Third bar (Delivery) should animate after third timeout
    act(() => {
      jest.advanceTimersByTime(100);
    });
    expect(performanceBars[2]).toHaveStyle('width: 65%');
    expect(performanceBars[3]).toHaveStyle('width: 0%'); // Not animated yet
    
    // Fourth bar (Confidence) should animate after fourth timeout
    act(() => {
      jest.advanceTimersByTime(100);
    });
    expect(performanceBars[3]).toHaveStyle('width: 70%');
    
    // All bars should now be at their full widths
    expect(performanceBars[0]).toHaveStyle('width: 85%');
    expect(performanceBars[1]).toHaveStyle('width: 75%');
    expect(performanceBars[2]).toHaveStyle('width: 65%');
    expect(performanceBars[3]).toHaveStyle('width: 70%');
  });

  test('handles different score values properly', () => {
    const customProps = {
      ...defaultProps,
      overall: { ...defaultProps.overall, score: 100 },
      content: { ...defaultProps.content, score: 50 },
      delivery: { ...defaultProps.delivery, score: 0 },
      confidence: { ...defaultProps.confidence, score: 25 }
    };
    
    render(<PerformanceChart {...customProps} />);
    
    // Check that the correct scores are displayed
    expect(screen.getByText('100%')).toBeInTheDocument();
    expect(screen.getByText('50%')).toBeInTheDocument();
    expect(screen.getByText('0%')).toBeInTheDocument();
    expect(screen.getByText('25%')).toBeInTheDocument();
    
    const performanceBars = Array.from(
      screen.getByTestId('performance-chart').querySelectorAll('.performance-bar')
    );
    
    // Check that data-width attributes are set correctly
    expect(performanceBars[0].getAttribute('data-width')).toBe('100%');
    expect(performanceBars[1].getAttribute('data-width')).toBe('50%');
    expect(performanceBars[2].getAttribute('data-width')).toBe('0%');
    expect(performanceBars[3].getAttribute('data-width')).toBe('25%');
    
    // Advance all timers
    act(() => {
      jest.advanceTimersByTime(400);
    });
    
    // Check animated widths match the scores
    expect(performanceBars[0]).toHaveStyle('width: 100%');
    expect(performanceBars[1]).toHaveStyle('width: 50%');
    expect(performanceBars[2]).toHaveStyle('width: 0%');
    expect(performanceBars[3]).toHaveStyle('width: 25%');
  });

  test('has consistent bar heights for all performance metrics', () => {
    render(<PerformanceChart {...defaultProps} />);
    
    const performanceBars = Array.from(
      screen.getByTestId('performance-chart').querySelectorAll('.performance-bar')
    );
    
    // All bars should have the same height
    performanceBars.forEach(bar => {
      expect(bar).toHaveClass('h-2.5');
    });
  });

  test('has proper transition styling for smooth animations', () => {
    render(<PerformanceChart {...defaultProps} />);
    
    const performanceBars = Array.from(
      screen.getByTestId('performance-chart').querySelectorAll('.performance-bar')
    );
    
    // All bars should have transition styling
    performanceBars.forEach(bar => {
      expect(bar).toHaveClass('transition-all');
      expect(bar).toHaveClass('duration-1000');
      expect(bar).toHaveClass('ease-out');
    });
  });
});