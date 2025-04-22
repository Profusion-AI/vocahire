import { NextResponse } from 'next/server';
import { z } from 'zod';
<<<<<<< HEAD
import { withAuth, AuthenticatedRequest } from '@/middleware/auth';
import { withRateLimit } from '@/middleware/rateLimit';
=======
import { withAuth, AuthenticatedRequest } from '@/middlewareUtils/auth';
import { withRateLimit } from '@/middlewareUtils/rateLimit';
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf

// Import types from the shared types
import {
  TranscriptionResult,
  AnalyticsResult,
  SentimentResult,
  SentimentType,
  Emotion
} from '../../../../../../ai-services/shared/types';

/**
 * Feedback Score Interface
 * Represents a numeric score with a label and description
 */
interface FeedbackScore {
  score: number;      // 0-100 score
  label: string;      // Brief label (e.g., "Excellent", "Good", "Needs Improvement")
  description: string; // Longer description explaining the score
}

/**
 * Feedback Point Interface
 * Represents a single strength or improvement point
 */
interface FeedbackPoint {
  title: string;      // Short title of the point
  description: string; // Detailed explanation of the point
}

/**
 * Complete Session Feedback Interface
 * Comprehensive feedback for an interview session
 */
interface SessionFeedback {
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
  
  // Additional analytics data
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
  
  // Sentiment and emotional analysis
  sentiment?: {
    overall: SentimentType;
    confidence: number;
    emotions: Emotion[];
  };
}

/**
 * User subscription tiers
 */
enum SubscriptionTier {
  FREE = 'free',
  STANDARD = 'standard',
  PREMIUM = 'premium'
}

/**
 * Function to apply tier-based masking to feedback data
 * Limits what data is available based on user's subscription tier
 */
function applyTierBasedMasking(
  feedback: SessionFeedback,
  tier: SubscriptionTier
): SessionFeedback {
  const maskedFeedback = { ...feedback };
  
  // Apply different levels of masking based on tier
  switch (tier) {
    case SubscriptionTier.FREE:
      // Free tier gets basic feedback only
      maskedFeedback.analytics = undefined;
      maskedFeedback.sentiment = undefined;
      
      // Limit improvements to just first item
      if (maskedFeedback.improvements.length > 1) {
        maskedFeedback.improvements = [maskedFeedback.improvements[0]];
        maskedFeedback.improvements[0].description += " (Subscribe to see more improvement suggestions)";
      }
      
      // Truncate summary
      if (maskedFeedback.summary.length > 200) {
        maskedFeedback.summary = maskedFeedback.summary.substring(0, 200) + 
          "... (Subscribe to see full summary)";
      }
      break;
      
    case SubscriptionTier.STANDARD:
      // Standard tier gets everything except detailed sentiment
      if (maskedFeedback.sentiment) {
        // Only include overall sentiment, not detailed emotions
        maskedFeedback.sentiment = {
          overall: maskedFeedback.sentiment.overall,
          confidence: maskedFeedback.sentiment.confidence,
          emotions: [] // Empty array instead of undefined to indicate it's intentionally empty
        };
      }
      break;
      
    case SubscriptionTier.PREMIUM:
      // Premium gets everything, no masking needed
      break;
  }
  
  return maskedFeedback;
}

/**
 * Mock function to get a user's subscription tier
 * In a real implementation, this would fetch from a database
 */
async function getUserSubscriptionTier(userId: string): Promise<SubscriptionTier> {
  // Mock implementation - in production, this would check a database
  // For now, return based on user ID to simulate different tiers
  if (userId.includes('premium')) {
    return SubscriptionTier.PREMIUM;
  } else if (userId.includes('standard')) {
    return SubscriptionTier.STANDARD;
  } else {
    return SubscriptionTier.FREE;
  }
}

/**
 * Mock function to get transcription data
 * In a real implementation, this would call the transcription microservice
 */
async function getTranscriptionData(sessionId: string): Promise<TranscriptionResult> {
  // Mock implementation - in production, this would call the actual API
  return {
    job_id: `transcription-${sessionId}`,
    status: 'completed',
    transcript: "I believe I'm a good fit for this role because I have experience with similar projects. In my previous position, I worked on a team that developed a similar application. Um, I think that my skills in JavaScript and React would be valuable here. I've also worked with Node.js backends before.",
    words: [],
    filler_words: ['um', 'uh', 'like'],
    pacing: {
      words_per_minute: 145,
      pauses: []
    }
  };
}

/**
 * Mock function to get analytics data
 * In a real implementation, this would call the analytics microservice
 */
async function getAnalyticsData(sessionId: string): Promise<AnalyticsResult> {
  // Mock implementation - in production, this would call the actual API
  return {
    job_id: `analytics-${sessionId}`,
    status: 'completed',
    speaking_time_seconds: 75,
    interruptions: 0,
    filler_word_count: 3,
    pace_wpm: 145,
    custom_feedback: "Your speaking pace is good, but you could reduce filler words."
  };
}

/**
 * Mock function to get sentiment data
 * In a real implementation, this would call the sentiment microservice
 */
async function getSentimentData(sessionId: string): Promise<SentimentResult> {
  // Mock implementation - in production, this would call the actual API
  return {
    job_id: `sentiment-${sessionId}`,
    status: 'completed',
    sentiment: 'positive',
    confidence: 0.85,
    emotions: [
      { label: 'confident', score: 0.7 },
      { label: 'enthusiastic', score: 0.6 },
      { label: 'nervous', score: 0.3 }
    ]
  };
}

/**
 * Function to generate comprehensive feedback from service data
 */
function generateComprehensiveFeedback(
  transcription: TranscriptionResult,
  analytics: AnalyticsResult,
  sentiment: SentimentResult
): SessionFeedback {
  // In a real implementation, this would use more sophisticated logic
  // possibly calling an AI service to generate detailed feedback
  
  // Calculate scores based on the various metrics
  const overallScore = Math.round((70 + Math.random() * 20)); // Random for demo
  const contentScore = Math.round((65 + Math.random() * 25));
  const deliveryScore = Math.round(Math.max(50, 100 - (analytics.filler_word_count * 5)));
  const confidenceScore = Math.round((sentiment.confidence * 100) * 0.7 + 30);
  
  return {
    overall: {
      score: overallScore,
      label: overallScore > 80 ? "Excellent" : overallScore > 65 ? "Good" : "Needs Improvement",
      description: `Your interview performance shows ${overallScore > 80 ? 'strength' : 'potential'} across multiple dimensions.`
    },
    content: {
      score: contentScore,
      label: contentScore > 80 ? "Excellent" : contentScore > 65 ? "Good" : "Needs Improvement",
      description: "Your response included relevant experience and skills for the position."
    },
    delivery: {
      score: deliveryScore,
      label: deliveryScore > 80 ? "Excellent" : deliveryScore > 65 ? "Good" : "Needs Improvement",
      description: `Your delivery had a good pace at ${analytics.pace_wpm} words per minute, with some filler words that could be reduced.`
    },
    confidence: {
      score: confidenceScore,
      label: confidenceScore > 80 ? "Excellent" : confidenceScore > 65 ? "Good" : "Needs Improvement",
      description: `You projected ${confidenceScore > 80 ? 'strong' : 'moderate'} confidence throughout your response.`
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
        description: `Your speaking rate of ${analytics.pace_wpm} words per minute is ideal for interview responses.`
      }
    ],
    improvements: [
      {
        title: "Reduce Filler Words",
        description: `Try to reduce filler words like "${transcription.filler_words.join(', ')}" for more polished responses.`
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
      speaking_time_seconds: analytics.speaking_time_seconds,
      interruptions: analytics.interruptions,
      filler_word_count: analytics.filler_word_count,
      pace_wpm: analytics.pace_wpm
    },
    sentiment: {
      overall: sentiment.sentiment,
      confidence: sentiment.confidence,
      emotions: sentiment.emotions
    }
  };
}

<<<<<<< HEAD
// GET handler - Retrieve feedback for a specific session
export const GET = withAuth(
  withRateLimit({ maxRequests: 10, windowMs: 60 * 1000 })(
    async (req: AuthenticatedRequest) => {
      try {
        // Get session ID from URL params
        const url = new URL(req.url);
        const sessionId = url.pathname.split('/').pop();
        
        if (!sessionId) {
          return NextResponse.json(
            { message: 'Session ID is required' },
            { status: 400 }
          );
        }
        
        // Get the user ID from the authenticated request
        const userId = req.user!.email;
        
        // Fetch data from all required services
        try {
          // In a real implementation, these would be parallel requests to microservices
          const [transcription, analytics, sentiment, userTier] = await Promise.all([
            getTranscriptionData(sessionId),
            getAnalyticsData(sessionId),
            getSentimentData(sessionId),
            getUserSubscriptionTier(userId)
          ]);
          
          // Generate comprehensive feedback from the service data
          const feedback = generateComprehensiveFeedback(transcription, analytics, sentiment);
          
          // Apply tier-based masking
          const maskedFeedback = applyTierBasedMasking(feedback, userTier);
          
          // Return the feedback with a 200 OK status
          return NextResponse.json(maskedFeedback, { status: 200 });
          
        } catch (serviceError: any) {
          console.error('Error fetching service data:', serviceError.message);
          
          return NextResponse.json(
            { message: 'Failed to retrieve feedback data from services.' },
            { status: 502 }
          );
        }
        
      } catch (error: any) {
        // Log the error (in a production environment, use proper logging)
        console.error('Error retrieving feedback:', error.message);
        
        // Return a friendly error message to the client
        return NextResponse.json(
          { message: 'Failed to retrieve feedback. Please try again later.' },
          { status: 500 }
        );
      }
    }
  )
);
=======
// Define the core GET handler logic
const getHandler = async (req: AuthenticatedRequest) => {
  try {
    // Get session ID from URL params
    const url = new URL(req.url);
    const sessionId = url.pathname.split('/').pop();
    
    if (!sessionId) {
      return NextResponse.json(
        { message: 'Session ID is required' },
        { status: 400 }
      );
    }
    
    // Get the user ID from the authenticated request
    const userId = req.user!.email;
    
    // Fetch data from all required services
    try {
      // In a real implementation, these would be parallel requests to microservices
      const [transcription, analytics, sentiment, userTier] = await Promise.all([
        getTranscriptionData(sessionId),
        getAnalyticsData(sessionId),
        getSentimentData(sessionId),
        getUserSubscriptionTier(userId)
      ]);
      
      // Generate comprehensive feedback from the service data
      const feedback = generateComprehensiveFeedback(transcription, analytics, sentiment);
      
      // Apply tier-based masking
      const maskedFeedback = applyTierBasedMasking(feedback, userTier);
      
      // Return the feedback with a 200 OK status
      return NextResponse.json(maskedFeedback, { status: 200 });
      
    } catch (serviceError: unknown) {
      if (serviceError && typeof serviceError === "object" && "message" in serviceError) {
        console.error('Error fetching service data:', (serviceError as { message: string }).message);
      } else {
        console.error('Error fetching service data:', serviceError);
      }
      
      return NextResponse.json(
        { message: 'Failed to retrieve feedback data from services.' },
        { status: 502 }
      );
    }
    
  } catch (error: unknown) {
    // Log the error (in a production environment, use proper logging)
    if (error && typeof error === "object" && "message" in error) {
      console.error('Error retrieving feedback:', (error as { message: string }).message);
    } else {
      console.error('Error retrieving feedback:', error);
    }
    
    // Return a friendly error message to the client
    return NextResponse.json(
      { message: 'Failed to retrieve feedback. Please try again later.' },
      { status: 500 }
    );
  }
};

// Apply rate limiting middleware
const rateLimitedGetHandler = withRateLimit({ maxRequests: 10, windowMs: 60 * 1000 })(getHandler);

// Apply authentication middleware and export
export const GET = withAuth(rateLimitedGetHandler);

// Define the core POST handler logic
const postHandler = async (req: AuthenticatedRequest) => {
  try {
    // Get session ID from URL params
    const url = new URL(req.url);
    const sessionId = url.pathname.split('/').pop();
    if (!sessionId) {
      return NextResponse.json(
        { message: 'Session ID is required' },
        { status: 400 }
      );
    }
    // Parse and validate request body
    const body = await req.json();
    const FeedbackSchema = z.object({
      rating: z.number().min(1).max(5),
      text: z.string().max(1000),
    });
    const parsed = FeedbackSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { message: 'Invalid feedback data', errors: parsed.error.errors },
        { status: 400 }
      );
    }
    // Store feedback (mock: in production, store in DB or send to analytics service)
    // Only store non-sensitive, necessary data
    // For demo, just log it
    console.log('[Feedback][POST] User feedback submitted:', {
      sessionId,
      user: req.user?.email,
      rating: parsed.data.rating,
      text: parsed.data.text,
    });
    // Respond success
    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error: unknown) {
    if (error && typeof error === "object" && "message" in error) {
      console.error('[Feedback][POST] Error submitting feedback:', (error as { message: string }).message);
    } else {
      console.error('[Feedback][POST] Error submitting feedback:', error);
    }
    return NextResponse.json(
      { message: 'Failed to submit feedback. Please try again later.' },
      { status: 500 }
    );
  }
};

// Apply rate limiting middleware
const rateLimitedPostHandler = withRateLimit({ maxRequests: 5, windowMs: 60 * 1000 })(postHandler);

// Apply authentication middleware and export
export const POST = withAuth(rateLimitedPostHandler);
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf
