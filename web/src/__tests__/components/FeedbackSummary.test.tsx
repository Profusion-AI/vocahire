import React from 'react';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import FeedbackSummary from '@/components/feedback/FeedbackSummary';
import { SessionFeedback, SubscriptionTier } from '@/types/feedback';

// Mock all child components to simplify testing
jest.mock('@/components/feedback/ScoreRingGroup', () => {
  return function MockedScoreRingGroup(props: any) {
    return (
      <div data-testid="mocked-score-ring-group" data-props={JSON.stringify(props)}>
        ScoreRingGroup Component
      </div>
    );
  };
});

jest.mock('@/components/feedback/StrengthsList', () => {
  return function MockedStrengthsList(props: any) {
    return (
      <div data-testid="mocked-strengths-list" data-props={JSON.stringify(props)}>
        StrengthsList Component
      </div>
    );
  };
});

jest.mock('@/components/feedback/ImprovementsList', () => {
  return function MockedImprovementsList(props: any) {
    return (
      <div data-testid="mocked-improvements-list" data-props={JSON.stringify(props)}>
        ImprovementsList Component
      </div>
    );
  };
});

jest.mock('@/components/feedback/PerformanceChart', () => {
  return function MockedPerformanceChart(props: any) {
    return (
      <div data-testid="mocked-performance-chart" data-props={JSON.stringify(props)}>
        PerformanceChart Component
      </div>
    );
  };
});

jest.mock('@/components/feedback/PremiumOverlay', () => {
  return function MockedPremiumOverlay(props: any) {
    const { children, isVisible, title, description } = props;
    return (
      <div 
        data-testid="mocked-premium-overlay" 
        data-is-visible={isVisible} 
        data-title={title}
        data-description={description}
      >
        {children}
      </div>
    );
  };
});

describe('FeedbackSummary Component', () => {
  // Sample feedback data for testing
  const mockFeedback: SessionFeedback = {
    overall: {
      score: 85,
      label: 'Excellent',
      description: 'Your overall performance was excellent.'
    },
    content: {
      score: 78,
      label: 'Good',
      description: 'Your content was well structured.'
    },
    delivery: {
      score: 65,
      label: 'Needs Improvement',
      description: 'Your delivery could be more polished.'
    },
    confidence: {
      score: 70,
      label: 'Good',
      description: 'You showed confidence in your responses.'
    },
    strengths: [
      {
        title: 'Clear Communication',
        description: 'You explained complex concepts clearly.'
      },
      {
        title: 'Engagement',
        description: 'You maintained good engagement.'
      }
    ],
    improvements: [
      {
        title: 'Body Language',
        description: 'Work on your body language.'
      },
      {
        title: 'Technical Depth',
        description: 'Provide more technical details.'
      }
    ],
    summary: 'This is a summary of your interview performance.',
    analytics: {
      speaking_time_seconds: 325,
      interruptions: 2,
      filler_word_count: 15,
      pace_wpm: 150,
      most_frequent_filler_words: [
        { word: 'um', count: 8 },
        { word: 'like', count: 5 }
      ]
    },
    sentiment: {
      overall: 'positive',
      confidence: 0.85,
      emotions: [
        { label: 'confidence', score: 0.75 },
        { label: 'enthusiasm', score: 0.65 }
      ]
    }
  };

  test('renders loading skeleton when isLoading is true', () => {
    render(
      <FeedbackSummary 
        feedback={mockFeedback} 
        subscriptionTier={SubscriptionTier.PREMIUM} 
        isLoading={true} 
      />
    );
    
    // Loading skeleton should be visible
    const loadingSkeleton = screen.getByTestId('loading-skeleton');
    expect(loadingSkeleton).toBeInTheDocument();
    
    // Main content should not be visible
    expect(screen.queryByText('Feedback Summary')).not.toBeInTheDocument();
  });

  test('renders all components with correct props for PREMIUM tier', () => {
    render(
      <FeedbackSummary 
        feedback={mockFeedback} 
        subscriptionTier={SubscriptionTier.PREMIUM} 
      />
    );
    
    // Check main title and summary
    expect(screen.getByText('Feedback Summary')).toBeInTheDocument();
    expect(screen.getByText('This is a summary of your interview performance.')).toBeInTheDocument();
    
    // Check that all child components are rendered
    expect(screen.getByTestId('mocked-score-ring-group')).toBeInTheDocument();
    expect(screen.getByTestId('mocked-strengths-list')).toBeInTheDocument();
    expect(screen.getByTestId('mocked-improvements-list')).toBeInTheDocument();
    expect(screen.getByTestId('mocked-performance-chart')).toBeInTheDocument();
    expect(screen.getByTestId('mocked-premium-overlay')).toBeInTheDocument();
    
    // Check that ScoreRingGroup receives correct props
    const scoreRingGroup = screen.getByTestId('mocked-score-ring-group');
    const scoreRingGroupProps = JSON.parse(scoreRingGroup.getAttribute('data-props') || '{}');
    expect(scoreRingGroupProps.overall).toEqual(mockFeedback.overall);
    expect(scoreRingGroupProps.content).toEqual(mockFeedback.content);
    expect(scoreRingGroupProps.delivery).toEqual(mockFeedback.delivery);
    expect(scoreRingGroupProps.confidence).toEqual(mockFeedback.confidence);
    
    // Check that StrengthsList receives correct props
    const strengthsList = screen.getByTestId('mocked-strengths-list');
    const strengthsListProps = JSON.parse(strengthsList.getAttribute('data-props') || '{}');
    expect(strengthsListProps.strengths).toEqual(mockFeedback.strengths);
    
    // Check that ImprovementsList receives correct props
    const improvementsList = screen.getByTestId('mocked-improvements-list');
    const improvementsListProps = JSON.parse(improvementsList.getAttribute('data-props') || '{}');
    expect(improvementsListProps.improvements).toEqual(mockFeedback.improvements);
    expect(improvementsListProps.subscriptionTier).toBe(SubscriptionTier.PREMIUM);
    
    // Check that PerformanceChart receives correct props
    const performanceChart = screen.getByTestId('mocked-performance-chart');
    const performanceChartProps = JSON.parse(performanceChart.getAttribute('data-props') || '{}');
    expect(performanceChartProps.overall).toEqual(mockFeedback.overall);
    expect(performanceChartProps.content).toEqual(mockFeedback.content);
    expect(performanceChartProps.delivery).toEqual(mockFeedback.delivery);
    expect(performanceChartProps.confidence).toEqual(mockFeedback.confidence);
    expect(performanceChartProps.isPremium).toBe(true);
    
    // Check that PremiumOverlay is not visible for premium users
    const premiumOverlay = screen.getByTestId('mocked-premium-overlay');
    expect(premiumOverlay.getAttribute('data-is-visible')).toBe('false');
  });

  test('renders all components with correct props for STANDARD tier', () => {
    render(
      <FeedbackSummary 
        feedback={mockFeedback} 
        subscriptionTier={SubscriptionTier.STANDARD} 
      />
    );
    
    // Check that PremiumOverlay is not visible for standard users
    const premiumOverlay = screen.getByTestId('mocked-premium-overlay');
    expect(premiumOverlay.getAttribute('data-is-visible')).toBe('false');
    
    // Standard tier doesn't show premium analytics
    expect(screen.queryByText('Advanced Analytics')).not.toBeInTheDocument();
  });

  test('renders all components with correct props for FREE tier', () => {
    render(
      <FeedbackSummary 
        feedback={mockFeedback} 
        subscriptionTier={SubscriptionTier.FREE} 
      />
    );
    
    // Check that PremiumOverlay is visible for free users
    const premiumOverlay = screen.getByTestId('mocked-premium-overlay');
    expect(premiumOverlay.getAttribute('data-is-visible')).toBe('true');
    expect(premiumOverlay.getAttribute('data-title')).toBe('Detailed Performance Analytics');
    
    // Free tier doesn't show premium analytics
    expect(screen.queryByText('Advanced Analytics')).not.toBeInTheDocument();
  });

  test('renders premium analytics section when user is premium', () => {
    render(
      <FeedbackSummary 
        feedback={mockFeedback} 
        subscriptionTier={SubscriptionTier.PREMIUM} 
      />
    );
    
    // Advanced analytics section should be visible for premium users
    expect(screen.getByText('Advanced Analytics')).toBeInTheDocument();
    
    // Check analytics data is displayed correctly
    expect(screen.getByText('Speaking Time')).toBeInTheDocument();
    expect(screen.getByText('5:25')).toBeInTheDocument(); // 325 seconds = 5:25
    
    expect(screen.getByText('Interruptions')).toBeInTheDocument();
    expect(screen.getByText('2')).toBeInTheDocument();
    
    expect(screen.getByText('Filler Words')).toBeInTheDocument();
    expect(screen.getByText('15')).toBeInTheDocument();
    
    expect(screen.getByText('Pace (WPM)')).toBeInTheDocument();
    expect(screen.getByText('150')).toBeInTheDocument();
  });

  test('does not render premium analytics section when user is not premium', () => {
    render(
      <FeedbackSummary 
        feedback={mockFeedback} 
        subscriptionTier={SubscriptionTier.STANDARD} 
      />
    );
    
    // Advanced analytics section should not be visible for standard users
    expect(screen.queryByText('Advanced Analytics')).not.toBeInTheDocument();
    expect(screen.queryByText('Speaking Time')).not.toBeInTheDocument();
  });

  test('applies animation styles to summary text', () => {
    render(
      <FeedbackSummary 
        feedback={mockFeedback} 
        subscriptionTier={SubscriptionTier.PREMIUM} 
      />
    );
    
    // Get the summary text element
    const summaryText = screen.getByText('This is a summary of your interview performance.');
    
    // Check animation styles
    expect(summaryText).toHaveStyle({
      animation: 'text-highlight-sweep 800ms ease-in-out forwards',
      backgroundSize: '200% 100%',
      backgroundImage: 'linear-gradient(to right, transparent 50%, rgba(79, 70, 229, 0.1) 50%)',
      backgroundPosition: '-100% 0'
    });
  });

  test('includes animation keyframes via style jsx', () => {
    render(
      <FeedbackSummary 
        feedback={mockFeedback} 
        subscriptionTier={SubscriptionTier.PREMIUM} 
      />
    );
    
    // Check if style tag exists with animation keyframes
    const styleElement = document.querySelector('style');
    expect(styleElement).toBeInTheDocument();
    
    // Check content of style element for keyframes definition
    const styleContent = styleElement?.textContent || '';
    expect(styleContent).toContain('@keyframes text-highlight-sweep');
    expect(styleContent).toContain('background-position: -100% 0');
    expect(styleContent).toContain('background-position: 0% 0');
  });

  test('handles missing analytics and sentiment data', () => {
    const feedbackWithoutPremiumData = {
      ...mockFeedback,
      analytics: undefined,
      sentiment: undefined
    };
    
    render(
      <FeedbackSummary 
        feedback={feedbackWithoutPremiumData} 
        subscriptionTier={SubscriptionTier.PREMIUM} 
      />
    );
    
    // Advanced analytics section should not be visible without analytics data
    expect(screen.queryByText('Advanced Analytics')).not.toBeInTheDocument();
  });
});