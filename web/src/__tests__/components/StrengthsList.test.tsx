<<<<<<< HEAD
=======
 
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf
import React from 'react';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import StrengthsList from '@/components/feedback/StrengthsList';
import { FeedbackPoint } from '@/types/feedback';

describe('StrengthsList Component', () => {
  // Mock data for testing
  const mockStrengths: FeedbackPoint[] = [
    {
      title: 'Clear Communication',
      description: 'You articulated your points clearly and effectively.'
    },
    {
      title: 'Strong Examples',
      description: 'You provided relevant examples to illustrate your experience.'
    },
    {
      title: 'Good Structure',
      description: 'Your responses were well-organized with a logical flow.'
    }
  ];

  test('renders with correct title and all strengths', () => {
    render(<StrengthsList strengths={mockStrengths} />);
    
    // Check that the component renders with correct heading
    expect(screen.getByText('Key Strengths')).toBeInTheDocument();
    
    // Check that all strength titles and descriptions are rendered
    mockStrengths.forEach(strength => {
      expect(screen.getByText(strength.title)).toBeInTheDocument();
      expect(screen.getByText(strength.description)).toBeInTheDocument();
    });
  });

  test('applies correct styling to container', () => {
    render(<StrengthsList strengths={mockStrengths} />);
    
    // Get the container element
    const container = screen.getByTestId('strengths-list');
    
    // Check container styling
    expect(container).toHaveClass('bg-white');
    expect(container).toHaveClass('rounded-lg');
    expect(container).toHaveClass('shadow-md');
    expect(container).toHaveClass('p-6');
    expect(container).toHaveClass('mb-6');
  });

  test('applies correct styling to strength cards', () => {
    render(<StrengthsList strengths={mockStrengths} />);
    
    // Get all strength cards
    const strengthCards = screen.getAllByText(/Clear Communication|Strong Examples|Good Structure/).map(
      el => el.closest('.feedback-card')
    );
    
    // Check if we got the right number of cards
    expect(strengthCards.length).toBe(mockStrengths.length);
    
    // Check styling on each card
    strengthCards.forEach(card => {
      expect(card).toHaveClass('bg-green-50');
      expect(card).toHaveClass('border-l-4');
      expect(card).toHaveClass('border-success-500');
      expect(card).toHaveClass('p-4');
      expect(card).toHaveClass('rounded-md');
    });
    
    // Check title styling
    const titles = screen.getAllByText(/Clear Communication|Strong Examples|Good Structure/);
    titles.forEach(title => {
      expect(title).toHaveClass('font-medium');
      expect(title).toHaveClass('text-success-700');
    });
  });

  test('sets up animations with correct delays', () => {
    render(<StrengthsList strengths={mockStrengths} />);
    
    // Get all strength cards
    const strengthCards = screen.getAllByText(/Clear Communication|Strong Examples|Good Structure/).map(
      el => el.closest('.feedback-card')
    );
    
    // Check animation styling on each card
    strengthCards.forEach((card, index) => {
      expect(card).toHaveStyle('opacity: 0');
      expect(card).toHaveStyle('animation: card-reveal 600ms cubic-bezier(0.34, 1.56, 0.64, 1) forwards');
      expect(card).toHaveStyle(`animation-delay: ${(index + 1) * 100}ms`);
    });
  });

  test('handles empty strengths array', () => {
    render(<StrengthsList strengths={[]} />);
    
    // Check that the heading is still rendered
    expect(screen.getByText('Key Strengths')).toBeInTheDocument();
    
    // Check that no cards are rendered
    const container = screen.getByTestId('strengths-list');
    const cards = container.querySelectorAll('.feedback-card');
    expect(cards.length).toBe(0);
  });

  test('includes global animation keyframes style', () => {
    render(<StrengthsList strengths={mockStrengths} />);
    
    // Check for style tag with animation keyframes
    const styleTag = document.querySelector('style');
    expect(styleTag).toBeInTheDocument();
    
    // Check that keyframes are defined
    const styleContent = styleTag?.textContent || '';
    expect(styleContent).toContain('@keyframes card-reveal');
    expect(styleContent).toContain('opacity: 0');
    expect(styleContent).toContain('transform: translateY(20px)');
    expect(styleContent).toContain('opacity: 1');
    expect(styleContent).toContain('transform: translateY(0)');
  });
});