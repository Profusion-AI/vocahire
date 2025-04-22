/**
 * Feedback interfaces used across the feedback components
 */

export interface FeedbackScore {
  score: number;      // 0-100 score
  label: string;      // Brief label (e.g., "Excellent", "Good", "Needs Improvement")
  description: string; // Longer description explaining the score
}

export interface FeedbackPoint {
  title: string;      // Short title of the point
  description: string; // Detailed explanation of the point
}

export interface SessionFeedback {
  // Overall session assessment
  overall: FeedbackScore;
  
  // Content quality assessment
  content: FeedbackScore;
  
  // Delivery assessment
  delivery: FeedbackScore;
  
  // Confidence assessment
  confidence: FeedbackScore;
  
  // Key strengths (3-5 points)
  strengths: FeedbackPoint[];
  
  // Areas for improvement (3-5 points)
  improvements: FeedbackPoint[];
  
  // Text summary of the feedback
  summary: string;
  
  // Additional analytics data (premium feature)
  analytics?: {
    speaking_time_seconds: number;
    interruptions: number;
    filler_word_count: number;
    pace_wpm: number;
    most_frequent_filler_words?: {
      word: string;
      count: number;
    }[];
  };
  
  // Sentiment and emotional analysis (premium feature)
  sentiment?: {
    overall: string;
    confidence: number;
    emotions: {
      label: string;
      score: number;
    }[];
  };
}

export enum SubscriptionTier {
  FREE = 'free',
  STANDARD = 'standard',
  PREMIUM = 'premium'
}