"use client";

import React, { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { SessionFeedback, SubscriptionTier } from '../../../../types/feedback';
import FeedbackSummary from '../../../../components/feedback/FeedbackSummary';

export default function InterviewResultsPage() {
  const params = useParams();
  const sessionId = params?.sessionId as string;
  
  const [feedbackData, setFeedbackData] = useState<SessionFeedback | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [userTier, setUserTier] = useState<SubscriptionTier>(SubscriptionTier.FREE);

  useEffect(() => {
    const fetchFeedback = async () => {
      if (!sessionId) return;
      
      try {
        setIsLoading(true);
        
        // Fetch feedback data from the API
        const response = await fetch(`/api/feedback/${sessionId}`);
        
        if (!response.ok) {
          throw new Error(`Error fetching feedback: ${response.statusText}`);
        }
        
        const data = await response.json();
        setFeedbackData(data.feedback);
        
        // Update user's subscription tier based on API response
        if (data.tier) {
          setUserTier(data.tier as SubscriptionTier);
        }
        
      } catch (err) {
        console.error('Failed to fetch feedback:', err);
        setError(err instanceof Error ? err.message : 'Failed to fetch feedback data');
      } finally {
        setIsLoading(false);
      }
    };

    fetchFeedback();
  }, [sessionId]);

  // Handle loading state
  if (isLoading) {
    return (
      <div className="container mx-auto px-4 py-8">
        <FeedbackSummary 
          feedback={{} as SessionFeedback} 
          subscriptionTier={userTier}
          isLoading={true}
        />
      </div>
    );
  }

  // Handle error state
  if (error || !feedbackData) {
    return (
      <div className="container mx-auto px-4 py-8">
        <div className="bg-white rounded-lg shadow-md p-6 text-center">
          <h2 className="text-2xl font-bold text-gray-800 mb-4">Error Loading Feedback</h2>
          <p className="text-red-500 mb-4">{error || 'Failed to load feedback data'}</p>
          <button 
            onClick={() => window.location.reload()}
            className="bg-primary-600 hover:bg-primary-700 text-white font-medium py-2 px-4 rounded-md transition-colors duration-200"
          >
            Try Again
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="max-w-5xl mx-auto">
        <h1 className="text-3xl font-bold text-gray-900 mb-6">Interview Feedback</h1>
        
        <FeedbackSummary 
          feedback={feedbackData}
          subscriptionTier={userTier}
        />
        
        <div className="text-center mt-10">
          <a 
            href="/interview/new" 
            className="bg-primary-600 hover:bg-primary-700 text-white font-medium py-3 px-6 rounded-md transition-colors duration-200"
          >
            Practice Another Interview
          </a>
        </div>
      </div>
    </div>
  );
}