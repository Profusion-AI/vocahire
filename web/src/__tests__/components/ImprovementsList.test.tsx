<<<<<<< HEAD
=======
/* eslint-disable @typescript-eslint/no-unused-vars */
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf
import React from 'react';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import ImprovementsList from '@/components/feedback/ImprovementsList';
import { FeedbackPoint, SubscriptionTier } from '@/types/feedback';

describe('ImprovementsList Component', () => {
  // Mock data for testing
  const mockImprovements: FeedbackPoint[] = [
    {
      title: 'Reduce Filler Words',
      description: 'Try to reduce filler words like "um", "uh", "like" for more polished responses.'
    },
    {
      title: 'More Specific Examples',
      description: 'Include more specific examples of your contributions to past projects.'
    },
    {
      title: 'Structured Response',
      description: 'Structure your response with a clearer beginning, middle, and end.'
    }
  ];

  test('renders with correct title and all improvements for premium tier', () => {
    render(
      <ImprovementsList 
        improvements={mockImprovements} 
        subscriptionTier={SubscriptionTier.PREMIUM}
      />
    );
    
    // Check that the component renders with correct heading
    expect(screen.getByText('Areas for Improvement')).toBeInTheDocument();
    
    // Check that all improvement titles and descriptions are rendered for premium tier
    mockImprovements.forEach(improvement => {
      expect(screen.getByText(improvement.title)).toBeInTheDocument();
      expect(screen.getByText(improvement.description)).toBeInTheDocument();
    });
    
    // Premium locked content indicator should not be present
<<<<<<< HEAD
    expect(screen.queryByText('Upgrade to See More')).not.toBeInTheDocument();
=======
    expect(screen.queryByText('Upgrade to see all improvement suggestions and detailed action plans')).not.toBeInTheDocument();
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf
  });

  test('renders with correct title and all improvements for standard tier', () => {
    render(
      <ImprovementsList 
        improvements={mockImprovements} 
        subscriptionTier={SubscriptionTier.STANDARD}
      />
    );
    
    // Check that all improvement titles and descriptions are rendered for standard tier
    mockImprovements.forEach(improvement => {
      expect(screen.getByText(improvement.title)).toBeInTheDocument();
      expect(screen.getByText(improvement.description)).toBeInTheDocument();
    });
    
    // Premium locked content indicator should not be present
<<<<<<< HEAD
    expect(screen.queryByText('Upgrade to See More')).not.toBeInTheDocument();
=======
    expect(screen.queryByText('Upgrade to see all improvement suggestions and detailed action plans')).not.toBeInTheDocument();
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf
  });

  test('renders only first improvement for free tier and shows locked content indicator', () => {
    render(
      <ImprovementsList 
        improvements={mockImprovements} 
        subscriptionTier={SubscriptionTier.FREE}
      />
    );
    
    // Check that only the first improvement is rendered
    expect(screen.getByText(mockImprovements[0].title)).toBeInTheDocument();
    expect(screen.getByText(mockImprovements[0].description)).toBeInTheDocument();
    
    // Second and third improvements should not be rendered
    expect(screen.queryByText(mockImprovements[1].title)).not.toBeInTheDocument();
    expect(screen.queryByText(mockImprovements[2].title)).not.toBeInTheDocument();
    
    // Premium locked content indicator should be present
<<<<<<< HEAD
    expect(screen.getByText('Upgrade to See More')).toBeInTheDocument();
    expect(screen.getByText('2 more improvement areas available')).toBeInTheDocument();
=======
    expect(screen.getByText('Upgrade to see all improvement suggestions and detailed action plans')).toBeInTheDocument();
    expect(screen.getByText('2 more improvement areas available')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Upgrade' })).toBeInTheDocument();
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf
  });

  test('handles single improvement for free tier without showing locked content', () => {
    // Test with only one improvement
    const singleImprovement = [mockImprovements[0]];
    
    render(
      <ImprovementsList 
        improvements={singleImprovement} 
        subscriptionTier={SubscriptionTier.FREE}
      />
    );
    
    // The single improvement should be rendered
    expect(screen.getByText(singleImprovement[0].title)).toBeInTheDocument();
    expect(screen.getByText(singleImprovement[0].description)).toBeInTheDocument();
    
    // Premium locked content indicator should NOT be present as there are no additional improvements
<<<<<<< HEAD
    expect(screen.queryByText('Upgrade to See More')).not.toBeInTheDocument();
=======
    expect(screen.queryByText('Upgrade to see all improvement suggestions and detailed action plans')).not.toBeInTheDocument();
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf
  });

  test('displays correct message for singular vs plural locked improvements', () => {
    // Test with two improvements (so only one is locked)
    const twoImprovements = mockImprovements.slice(0, 2);
    
    render(
      <ImprovementsList 
        improvements={twoImprovements} 
        subscriptionTier={SubscriptionTier.FREE}
      />
    );
    
    // Check for singular form
    expect(screen.getByText('1 more improvement area available')).toBeInTheDocument();
    
    // Test with full set (three improvements, so two are locked)
    const { rerender } = render(
      <ImprovementsList 
        improvements={mockImprovements} 
        subscriptionTier={SubscriptionTier.FREE}
      />
    );
    
    // Check for plural form
    expect(screen.getByText('2 more improvement areas available')).toBeInTheDocument();
  });

  test('applies correct styling to improvement cards', () => {
    render(
      <ImprovementsList 
        improvements={mockImprovements} 
        subscriptionTier={SubscriptionTier.PREMIUM}
      />
    );
    
    // Check container styling
    const container = screen.getByTestId('improvements-list');
    expect(container).toHaveClass('bg-white');
    expect(container).toHaveClass('rounded-lg');
    expect(container).toHaveClass('shadow-md');
    
    // Check individual improvement card styling
    const improvementCards = screen.getAllByText(/Reduce Filler Words|More Specific Examples|Structured Response/).map(
      el => el.closest('.feedback-card')
    );
    
    improvementCards.forEach(card => {
<<<<<<< HEAD
      expect(card).toHaveClass('bg-yellow-50');
=======
      expect(card).toHaveClass('bg-amber-50');
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf
      expect(card).toHaveClass('border-l-4');
      expect(card).toHaveClass('border-warning-500');
    });
    
    // Check title styling
    const titles = screen.getAllByText(/Reduce Filler Words|More Specific Examples|Structured Response/);
    titles.forEach(title => {
      expect(title).toHaveClass('font-medium');
      expect(title).toHaveClass('text-warning-700');
    });
  });

  test('sets up animations with correct delays', () => {
    render(
      <ImprovementsList 
        improvements={mockImprovements} 
        subscriptionTier={SubscriptionTier.PREMIUM}
      />
    );
    
    // Get all improvement cards
    const improvementCards = screen.getAllByText(/Reduce Filler Words|More Specific Examples|Structured Response/).map(
      el => el.closest('.feedback-card')
    );
    
    // Check animation properties on each card
    improvementCards.forEach((card, index) => {
      expect(card).toHaveStyle('opacity: 0');
      expect(card).toHaveStyle('animation: card-reveal 600ms cubic-bezier(0.34, 1.56, 0.64, 1) forwards');
      expect(card).toHaveStyle(`animation-delay: ${(index + 1) * 100}ms`);
    });
  });

  test('applies correct styling to locked content indicator', () => {
    render(
      <ImprovementsList 
        improvements={mockImprovements} 
        subscriptionTier={SubscriptionTier.FREE}
      />
    );
    
    // Check locked content card styling
<<<<<<< HEAD
    const lockedCard = screen.getByText('Upgrade to See More').closest('.feedback-card');
    expect(lockedCard).toHaveClass('relative');
    expect(lockedCard).toHaveClass('bg-gray-50');
    expect(lockedCard).toHaveClass('border-l-4');
    expect(lockedCard).toHaveClass('border-gray-300');
    
    // Check overlay styling
    const overlay = lockedCard?.querySelector('.absolute');
    expect(overlay).toHaveClass('inset-0');
    expect(overlay).toHaveClass('bg-white');
    expect(overlay).toHaveClass('bg-opacity-60');
    expect(overlay).toHaveClass('backdrop-filter');
    expect(overlay).toHaveClass('backdrop-blur-sm');
    
    // Check button styling
    const button = screen.getByText('Upgrade to See More');
    expect(button).toHaveClass('bg-primary-600');
    expect(button).toHaveClass('text-white');
    expect(button).toHaveClass('animate-pulse');
=======
    const lockedText = screen.getByText('Upgrade to see all improvement suggestions and detailed action plans');
    // Find the card by traversing up to a div with both classes
    let lockedCard = lockedText.parentElement;
    while (lockedCard && !(lockedCard.classList.contains('bg-gray-50') && lockedCard.classList.contains('border-gray-300'))) {
      lockedCard = lockedCard.parentElement;
    }
    expect(lockedCard).toBeTruthy();
    expect(lockedCard).toHaveClass('bg-gray-50');
    expect(lockedCard).toHaveClass('border-gray-300');
    // Check button styling
    const button = screen.getByRole('button', { name: 'Upgrade' });
    expect(button).toHaveClass('bg-primary-600');
    expect(button).toHaveClass('text-white');
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf
  });

  test('handles empty improvements array', () => {
    render(
      <ImprovementsList 
        improvements={[]} 
        subscriptionTier={SubscriptionTier.PREMIUM}
      />
    );
    
    // Check that the heading is still rendered
    expect(screen.getByText('Areas for Improvement')).toBeInTheDocument();
    
    // Check that no improvement cards are rendered
    const container = screen.getByTestId('improvements-list');
    expect(container.querySelectorAll('.feedback-card')).toHaveLength(0);
  });
});