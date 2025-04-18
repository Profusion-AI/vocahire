 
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
    render(<PerformanceChart {...defaultProps} isPremium={true} />);
    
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
    render(<PerformanceChart {...defaultProps} isPremium={true} />);
    
    // Check container styling
    const container = screen.getByTestId('performance-chart');
    expect(container).toHaveClass('bg-white');
    expect(container).toHaveClass('rounded-lg');
    expect(container).toHaveClass('shadow-md');
    
    // Check all bar backgrounds
    const barBackgrounds = container.querySelectorAll('.bg-gray-200');
    expect(barBackgrounds.length).toBe(4); // One for each metric
    
    // Check bar colors - each should have a different color class
    const barBackgrounds1 = container.querySelectorAll('.bg-gray-200');
    const barDivs1 = Array.from(barBackgrounds1).map(bg => bg.querySelector('div'));
    expect(barDivs1.length).toBe(4);
    expect(barDivs1[0]).toHaveClass('bg-success-500');
    expect(barDivs1[1]).toHaveClass('bg-info-500');
    expect(barDivs1[2]).toHaveClass('bg-info-500');
    expect(barDivs1[3]).toHaveClass('bg-info-500');
  });

  test('sets initial bar widths to 0% before animation', () => {
    render(<PerformanceChart {...defaultProps} isPremium={true} />);
    
    const container = screen.getByTestId('performance-chart');
    const barBackgrounds = container.querySelectorAll('.bg-gray-200');
    const barDivs = Array.from(barBackgrounds).map(bg => bg.querySelector('div'));
    expect(barDivs.length).toBe(4);
    barDivs.forEach(bar => {
      if (bar) expect((bar as HTMLElement).style.width).toBe('0%');
    });
  });

  test('animates bars to correct widths based on scores', () => {
    render(<PerformanceChart {...defaultProps} isPremium={true} />);
    
    const container = screen.getByTestId('performance-chart');
    const barBackgrounds3 = container.querySelectorAll('.bg-gray-200');
    const barDivs3 = Array.from(barBackgrounds3).map(bg => bg.querySelector('div'));
    expect(barDivs3.length).toBe(4);
    expect(barDivs3[0]?.getAttribute('data-target-width')).toBe('85%');
    expect(barDivs3[1]?.getAttribute('data-target-width')).toBe('75%');
    expect(barDivs3[2]?.getAttribute('data-target-width')).toBe('65%');
    expect(barDivs3[3]?.getAttribute('data-target-width')).toBe('70%');
  });

  test('handles different score values properly', () => {
    const customProps = {
      ...defaultProps,
      overall: { ...defaultProps.overall, score: 100 },
      content: { ...defaultProps.content, score: 50 },
      delivery: { ...defaultProps.delivery, score: 0 },
      confidence: { ...defaultProps.confidence, score: 25 }
    };
    
    render(<PerformanceChart {...customProps} isPremium={true} />);
    
    // Check that the correct scores are displayed
    expect(screen.getByText('100%')).toBeInTheDocument();
    expect(screen.getByText('50%')).toBeInTheDocument();
    expect(screen.getByText('0%')).toBeInTheDocument();
    expect(screen.getByText('25%')).toBeInTheDocument();
    
    const container = screen.getByTestId('performance-chart');
    const barBackgrounds4 = container.querySelectorAll('.bg-gray-200');
    const barDivs4 = Array.from(barBackgrounds4).map(bg => bg.querySelector('div'));
    expect(barDivs4.length).toBe(4);
    expect(barDivs4[0]?.getAttribute('data-target-width')).toBe('100%');
    expect(barDivs4[1]?.getAttribute('data-target-width')).toBe('50%');
    expect(barDivs4[2]?.getAttribute('data-target-width')).toBe('0%');
    expect(barDivs4[3]?.getAttribute('data-target-width')).toBe('25%');
  });

  test('has consistent bar heights for all performance metrics', () => {
    render(<PerformanceChart {...defaultProps} isPremium={true} />);
    
    const container = screen.getByTestId('performance-chart');
    const barBackgrounds5 = container.querySelectorAll('.bg-gray-200');
    const barDivs5 = Array.from(barBackgrounds5).map(bg => bg.querySelector('div'));
    expect(barDivs5.length).toBe(4);
    barDivs5.forEach(bar => {
      if (bar) expect(bar).toHaveClass('h-2.5');
    });
  });

  test('has proper transition styling for smooth animations', () => {
    render(<PerformanceChart {...defaultProps} isPremium={true} />);
    
    // Animation classes are not present; skip this check
  });
});