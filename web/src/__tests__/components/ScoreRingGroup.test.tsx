import React from 'react';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import ScoreRingGroup from '@/components/feedback/ScoreRingGroup';
import { FeedbackScore } from '@/types/feedback';

// Mock the ScoreRing component to isolate the tests for ScoreRingGroup
jest.mock('@/components/feedback/ScoreRing', () => {
  return jest.fn(({ score, label, description, color }) => (
    <div data-testid={`mocked-score-ring-${label.toLowerCase()}`}>
      <div data-score={score}></div>
      <div data-label={label}></div>
      <div data-description={description}></div>
      <div data-color={color}></div>
    </div>
  ));
});

describe('ScoreRingGroup Component', () => {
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

  test('renders with title and four score rings', () => {
    render(<ScoreRingGroup {...defaultProps} />);
    
    // Check title is rendered
    expect(screen.getByText('Performance Scores')).toBeInTheDocument();
    
    // Check all four score rings are rendered
    expect(screen.getByTestId('mocked-score-ring-overall')).toBeInTheDocument();
    expect(screen.getByTestId('mocked-score-ring-content')).toBeInTheDocument();
    expect(screen.getByTestId('mocked-score-ring-delivery')).toBeInTheDocument();
    expect(screen.getByTestId('mocked-score-ring-confidence')).toBeInTheDocument();
  });

  test('passes correct props to each ScoreRing', () => {
    render(<ScoreRingGroup {...defaultProps} />);
    
    // Check overall props
    const overallRing = screen.getByTestId('mocked-score-ring-overall');
    expect(overallRing.querySelector('[data-score]')).toHaveAttribute('data-score', '85');
    expect(overallRing.querySelector('[data-label]')).toHaveAttribute('data-label', 'Overall');
    expect(overallRing.querySelector('[data-description]')).toHaveAttribute(
      'data-description', defaultProps.overall.description
    );
    expect(overallRing.querySelector('[data-color]')).toHaveAttribute('data-color', '#4F46E5');
    
    // Check content props
    const contentRing = screen.getByTestId('mocked-score-ring-content');
    expect(contentRing.querySelector('[data-score]')).toHaveAttribute('data-score', '75');
    expect(contentRing.querySelector('[data-label]')).toHaveAttribute('data-label', 'Content');
    expect(contentRing.querySelector('[data-description]')).toHaveAttribute(
      'data-description', defaultProps.content.description
    );
    expect(contentRing.querySelector('[data-color]')).toHaveAttribute('data-color', '#10B981');
    
    // Check delivery props
    const deliveryRing = screen.getByTestId('mocked-score-ring-delivery');
    expect(deliveryRing.querySelector('[data-score]')).toHaveAttribute('data-score', '65');
    expect(deliveryRing.querySelector('[data-label]')).toHaveAttribute('data-label', 'Delivery');
    expect(deliveryRing.querySelector('[data-description]')).toHaveAttribute(
      'data-description', defaultProps.delivery.description
    );
    expect(deliveryRing.querySelector('[data-color]')).toHaveAttribute('data-color', '#F59E0B');
    
    // Check confidence props
    const confidenceRing = screen.getByTestId('mocked-score-ring-confidence');
    expect(confidenceRing.querySelector('[data-score]')).toHaveAttribute('data-score', '70');
    expect(confidenceRing.querySelector('[data-label]')).toHaveAttribute('data-label', 'Confidence');
    expect(confidenceRing.querySelector('[data-description]')).toHaveAttribute(
      'data-description', defaultProps.confidence.description
    );
    expect(confidenceRing.querySelector('[data-color]')).toHaveAttribute('data-color', '#6366F1');
  });

  test('applies correct styling to container', () => {
    render(<ScoreRingGroup {...defaultProps} />);
    
    // Get the parent container
    const container = screen.getByText('Performance Scores').closest('div');
    expect(container).toHaveClass('bg-white');
    expect(container).toHaveClass('rounded-lg');
    expect(container).toHaveClass('shadow-md');
    expect(container).toHaveClass('p-6');
    expect(container).toHaveClass('mb-6');
  });

  test('applies grid layout to score rings container', () => {
    render(<ScoreRingGroup {...defaultProps} />);
    
    // Get the grid container
    const gridContainer = screen.getByTestId('score-ring-group');
    expect(gridContainer).toHaveClass('grid');
    expect(gridContainer).toHaveClass('grid-cols-2');
    expect(gridContainer).toHaveClass('md:grid-cols-4');
    expect(gridContainer).toHaveClass('gap-4');
  });
});