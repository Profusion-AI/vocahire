<<<<<<< HEAD
=======
/* eslint-disable @typescript-eslint/no-explicit-any, @typescript-eslint/no-unused-vars */
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf
import { SessionFeedback, SubscriptionTier, FeedbackScore, FeedbackPoint } from '../types/feedback';

// Mock feedback data
export const mockFeedbackScore: FeedbackScore = {
  score: 85,
  label: "Excellent",
  description: "Your performance was excellent in this area."
};

export const mockFeedbackPoint: FeedbackPoint = {
  title: "Great Communication",
  description: "You communicated your ideas clearly and concisely."
};

// Mock session feedback for different tiers
export const mockFullFeedback: SessionFeedback = {
  overall: {
    score: 82,
    label: "Excellent",
    description: "Your overall interview performance shows strength across multiple dimensions."
  },
  content: {
    score: 78,
    label: "Good",
    description: "Your response included relevant experience and skills for the position."
  },
  delivery: {
    score: 85,
    label: "Excellent",
    description: "Your delivery had a good pace at 145 words per minute, with some filler words that could be reduced."
  },
  confidence: {
    score: 79,
    label: "Good",
    description: "You projected moderate confidence throughout your response."
  },
  strengths: [
    {
      title: "Relevant Experience",
      description: "You effectively highlighted your relevant project experience."
    },
    {
      title: "Technical Skills",
      description: "You clearly articulated your technical skills that match the job requirements."
    },
    {
      title: "Speaking Pace",
      description: "Your speaking rate of 145 words per minute is ideal for interview responses."
    }
  ],
  improvements: [
    {
      title: "Reduce Filler Words",
      description: "Try to reduce filler words like 'um, uh, like' for more polished responses."
    },
    {
      title: "More Specific Examples",
      description: "Include more specific examples of your contributions to past projects."
    },
    {
      title: "Structured Response",
      description: "Structure your response with a clearer beginning, middle, and end."
    }
  ],
  summary: "Your interview response demonstrated relevant experience and technical skills that align well with the position. Your speaking pace was good, but you could improve by reducing filler words and providing more specific examples of your past work. With a more structured response format, you could deliver an even stronger interview performance.",
  analytics: {
    speaking_time_seconds: 75,
    interruptions: 0,
    filler_word_count: 3,
    pace_wpm: 145,
    most_frequent_filler_words: [
      { word: "um", count: 2 },
      { word: "like", count: 1 }
    ]
  },
  sentiment: {
    overall: "positive",
    confidence: 0.85,
    emotions: [
      { label: "confident", score: 0.7 },
      { label: "enthusiastic", score: 0.6 },
      { label: "nervous", score: 0.3 }
    ]
  }
};

// Mock premium tier feedback (full access)
export const mockPremiumFeedback = mockFullFeedback;

// Mock standard tier feedback (limited sentiment data)
export const mockStandardFeedback: SessionFeedback = {
  ...mockFullFeedback,
  sentiment: {
    overall: mockFullFeedback.sentiment!.overall,
    confidence: mockFullFeedback.sentiment!.confidence,
    emotions: [] // Standard tier doesn't get detailed emotions
  }
};

// Mock free tier feedback (limited improvements, truncated summary, no analytics/sentiment)
export const mockFreeFeedback: SessionFeedback = {
  ...mockFullFeedback,
  improvements: [
    {
      ...mockFullFeedback.improvements[0],
      description: mockFullFeedback.improvements[0].description + " (Subscribe to see more improvement suggestions)"
    }
  ],
  summary: mockFullFeedback.summary.substring(0, 200) + "... (Subscribe to see full summary)",
  analytics: undefined,
  sentiment: undefined
};

// Mock fetch response
export const mockFetchResponse = (data: any, ok = true, status = 200) => {
  return Promise.resolve({
    ok,
    status,
    json: () => Promise.resolve(data)
  });
};

// Mock user authentication for testing
export const mockAuthUser = {
  email: 'test@example.com',
  name: 'Test User'
};

export const mockPremiumUser = {
  email: 'premium-user@example.com',
  name: 'Premium User'
};

export const mockStandardUser = {
  email: 'standard-user@example.com',
  name: 'Standard User'
};

export const mockFreeUser = {
  email: 'free-user@example.com',
  name: 'Free User'
};

// Window size helper for responsive testing
export const setWindowSize = (width: number, height: number) => {
  Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: width });
  Object.defineProperty(window, 'innerHeight', { writable: true, configurable: true, value: height });
  window.dispatchEvent(new Event('resize'));
};