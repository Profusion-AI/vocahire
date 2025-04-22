import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import InterviewResultsPage from '@/app/interview/results/[sessionId]/page';
import { SessionFeedback, SubscriptionTier } from '@/types/feedback';

// Mock the useParams hook
jest.mock('next/navigation', () => ({
  useParams: jest.fn(() => ({ sessionId: 'test-session-123' })),
}));

// Mock the FeedbackSummary component to simplify testing
jest.mock('@/components/feedback/FeedbackSummary', () => {
  return function MockedFeedbackSummary(props: any) {
    return (
      <div data-testid="mocked-feedback-summary" data-props={JSON.stringify(props)}>
        {props.isLoading ? 'Loading Feedback...' : 'Feedback Summary Component'}
      </div>
    );
  };
});

describe('InterviewResultsPage', () => {
  // Mock fetch response
  const mockFeedbackData: SessionFeedback = {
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
      }
    ],
    improvements: [
      {
        title: 'Body Language',
        description: 'Work on your body language.'
      }
    ],
    summary: 'Test summary of the interview performance'
  };

  beforeEach(() => {
    // Reset fetch mock before each test
    global.fetch = jest.fn();
  });

  test('renders loading state initially', () => {
    // Mock the fetch function
    (global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: true,
      json: async () => ({ feedback: mockFeedbackData, tier: SubscriptionTier.PREMIUM }),
    });

    render(<InterviewResultsPage />);
    
    // Should show loading state initially
    const loadingComponent = screen.getByTestId('mocked-feedback-summary');
    expect(loadingComponent.textContent).toContain('Loading Feedback');
    
    // Verify loading props are passed correctly
    const props = JSON.parse(loadingComponent.getAttribute('data-props') || '{}');
    expect(props.isLoading).toBe(true);
  });

  test('renders feedback data after successful API call', async () => {
    // Mock the fetch function
    (global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: true,
      json: async () => ({ feedback: mockFeedbackData, tier: SubscriptionTier.PREMIUM }),
    });

    render(<InterviewResultsPage />);
    
    // Wait for the data to load
    await waitFor(() => {
      const feedbackSummary = screen.getByTestId('mocked-feedback-summary');
      const props = JSON.parse(feedbackSummary.getAttribute('data-props') || '{}');
      expect(props.isLoading).toBe(false);
    });
    
    // Check page title is rendered
    expect(screen.getByText('Interview Feedback')).toBeInTheDocument();
    
    // Check that FeedbackSummary gets the correct props
    const feedbackSummary = screen.getByTestId('mocked-feedback-summary');
    const props = JSON.parse(feedbackSummary.getAttribute('data-props') || '{}');
    expect(props.feedback).toEqual(mockFeedbackData);
    expect(props.subscriptionTier).toBe(SubscriptionTier.PREMIUM);
  });

  test('renders error state when API call fails', async () => {
    // Mock a failed fetch response
    (global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: false,
      statusText: 'Internal Server Error',
    });

    render(<InterviewResultsPage />);
    
    // Wait for the error to be displayed
    await waitFor(() => {
      expect(screen.getByText('Error Loading Feedback')).toBeInTheDocument();
    });
    
    // Check that error message is displayed
    expect(screen.getByText(/Error fetching feedback: Internal Server Error/i)).toBeInTheDocument();
    
    // Check that retry button is displayed
    const retryButton = screen.getByRole('button', { name: /try again/i });
    expect(retryButton).toBeInTheDocument();
  });

  test('renders error state when JSON parsing fails', async () => {
    // Mock a fetch that throws during JSON parsing
    (global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: true,
      json: async () => { throw new Error('Invalid JSON'); },
    });

    render(<InterviewResultsPage />);
    
    // Wait for the error to be displayed
    await waitFor(() => {
      expect(screen.getByText('Error Loading Feedback')).toBeInTheDocument();
    });
    
    // Check that error message is displayed
    expect(screen.getByText(/Failed to fetch feedback: Invalid JSON/i)).toBeInTheDocument();
  });

  test('renders the "Practice Another Interview" button', async () => {
    // Mock the fetch function
    (global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: true,
      json: async () => ({ feedback: mockFeedbackData, tier: SubscriptionTier.PREMIUM }),
    });

    render(<InterviewResultsPage />);
    
    // Wait for the data to load
    await waitFor(() => {
      const feedbackSummary = screen.getByTestId('mocked-feedback-summary');
      const props = JSON.parse(feedbackSummary.getAttribute('data-props') || '{}');
      expect(props.isLoading).toBe(false);
    });
    
    // Check that the "Practice Another Interview" button is displayed
    const practiceButton = screen.getByRole('link', { name: /practice another interview/i });
    expect(practiceButton).toBeInTheDocument();
    expect(practiceButton).toHaveAttribute('href', '/interview/new');
  });

  test('calls API with correct session ID from params', async () => {
    // Mock the fetch function
    (global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: true,
      json: async () => ({ feedback: mockFeedbackData, tier: SubscriptionTier.PREMIUM }),
    });

    render(<InterviewResultsPage />);
    
    // Wait for fetch to be called
    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledTimes(1);
    });
    
    // Check that fetch was called with the correct URL
    expect(global.fetch).toHaveBeenCalledWith('/api/feedback/test-session-123');
  });
});