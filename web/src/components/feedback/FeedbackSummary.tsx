import React from 'react';
import { SessionFeedback, SubscriptionTier } from '@/types/feedback';
import ScoreRingGroup from './ScoreRingGroup';
import PerformanceChart from './PerformanceChart';
import StrengthsList from './StrengthsList';
import ImprovementsList from './ImprovementsList';
import PremiumOverlay from './PremiumOverlay';

interface FeedbackSummaryProps {
  feedback: SessionFeedback;
  subscriptionTier: SubscriptionTier;
  isLoading?: boolean;
}

const FeedbackSummary: React.FC<FeedbackSummaryProps> = ({
  feedback,
  subscriptionTier,
  isLoading = false,
}) => {
  // Determine what features are available based on subscription tier
  const showDetailedAnalysis = subscriptionTier !== SubscriptionTier.FREE;
  const showTranscriptAnalysis = subscriptionTier === SubscriptionTier.PREMIUM;
  
  if (isLoading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="bg-white shadow-md rounded-lg p-6">
          <div className="h-6 bg-gray-200 rounded w-1/4 mb-4"></div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="flex flex-col items-center">
                <div className="rounded-full bg-gray-200 h-24 w-24 mb-2"></div>
                <div className="h-4 bg-gray-200 rounded w-20 mb-2"></div>
                <div className="h-3 bg-gray-200 rounded w-24"></div>
              </div>
            ))}
          </div>
        </div>
        
        <div className="bg-white shadow-md rounded-lg p-6">
          <div className="h-6 bg-gray-200 rounded w-1/4 mb-4"></div>
          <div className="space-y-4">
            {[...Array(4)].map((_, i) => (
              <div key={i}>
                <div className="flex justify-between mb-1">
                  <div className="h-4 bg-gray-200 rounded w-24"></div>
                  <div className="h-4 bg-gray-200 rounded w-12"></div>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-2.5"></div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }
  
  return (
    <div className="space-y-6" data-testid="feedback-summary">
      {/* Score rings for visual overview */}
      <ScoreRingGroup
        overall={feedback.overall}
        content={feedback.content}
        delivery={feedback.delivery}
        confidence={feedback.confidence}
      />
      
      {/* Performance chart with more granular metrics */}
      <PremiumOverlay
        title="Detailed Performance Metrics"
        description="Upgrade to access detailed performance metrics and personalized improvement tips."
        isVisible={showDetailedAnalysis === false}
      >
        <PerformanceChart
          overall={feedback.overall}
          content={feedback.content}
          delivery={feedback.delivery}
          confidence={feedback.confidence}
          isPremium={showDetailedAnalysis}
        />
      </PremiumOverlay>
      
      {/* Summary section */}
      <div className="bg-white shadow-md rounded-lg p-6">
        <h3 className="text-xl font-semibold text-gray-800 mb-4">Interview Summary</h3>
        <p className="text-gray-700 mb-6 whitespace-pre-line">
          {feedback.summary}
        </p>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {/* Strengths list */}
          <StrengthsList strengths={feedback.strengths} />
          
          {/* Areas for improvement */}
          <ImprovementsList
            improvements={feedback.improvements}
            subscriptionTier={subscriptionTier}
          />
        </div>
      </div>
      
      {/* Transcript analysis (premium feature) */}
      <PremiumOverlay
        title="In-Depth Transcript Analysis"
        description="Upgrade to Professional for word-by-word analysis of your interview responses."
        isVisible={showTranscriptAnalysis === false}
      >
        <div className="bg-white shadow-md rounded-lg p-6">
          <h3 className="text-xl font-semibold text-gray-800 mb-4">Transcript Analysis</h3>
          {feedback.analytics ? (
            <div className="whitespace-pre-line text-gray-700">
              <p className="mb-2"><strong>Speaking Time:</strong> {feedback.analytics.speaking_time_seconds} seconds</p>
              <p className="mb-2"><strong>Pace:</strong> {feedback.analytics.pace_wpm} words per minute</p>
              <p className="mb-2"><strong>Interruptions:</strong> {feedback.analytics.interruptions}</p>
              <p><strong>Filler Words:</strong> {feedback.analytics.filler_word_count} occurrences</p>
              
              {feedback.analytics.most_frequent_filler_words && feedback.analytics.most_frequent_filler_words.length > 0 && (
                <div className="mt-4">
                  <p className="font-medium">Most Common Filler Words:</p>
                  <ul className="list-disc list-inside">
                    {feedback.analytics.most_frequent_filler_words.map((item, index) => (
<<<<<<< HEAD
                      <li key={index}>"{item.word}" - {item.count} times</li>
=======
                      <li key={index}>&quot;{item.word}&quot; - {item.count} times</li>
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ) : (
            <p className="text-gray-600 italic">Transcript analysis is not available for this interview.</p>
          )}
        </div>
      </PremiumOverlay>
    </div>
  );
};

export default FeedbackSummary;