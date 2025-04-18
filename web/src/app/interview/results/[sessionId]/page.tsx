"use client";

import React, { useEffect, useState } from 'react';
import FeedbackModal from '../../../../components/feedback/FeedbackModal';
import { useParams } from 'next/navigation';
import { SessionFeedback, SubscriptionTier } from '../../../../types/feedback';
import FeedbackSummary from '../../../../components/feedback/FeedbackSummary';

export default function InterviewResultsPage() {
  const [showFeedbackModal, setShowFeedbackModal] = useState(false);
  const params = useParams();
  const sessionId = params?.sessionId as string;
  console.log('[VocaHire][Results] Loaded with sessionId:', sessionId);
  
  const [feedbackData, setFeedbackData] = useState<SessionFeedback | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [userTier, setUserTier] = useState<SubscriptionTier>(SubscriptionTier.FREE);

  useEffect(() => {
    const fetchFeedback = async () => {
      if (!sessionId) {
        console.warn('[VocaHire][Results] No sessionId found in params');
        return;
      }
      
      try {
        setIsLoading(true);
        console.log('[VocaHire][Results] Fetching feedback for session:', sessionId);
        
        // Fetch feedback data from the API
        const response = await fetch(`/api/feedback/${sessionId}`);
        console.log('[VocaHire][Results] GET /api/feedback status:', response.status);
        
        if (!response.ok) {
          const errText = await response.text();
          console.error('[VocaHire][Results] Error fetching feedback:', errText);
          throw new Error(`Error fetching feedback: ${response.statusText}`);
        }
        
        const data = await response.json();
        setFeedbackData(data.feedback);
        console.log('[VocaHire][Results] Feedback data:', data.feedback);
        
        // Update user's subscription tier based on API response
        if (data.tier) {
          setUserTier(data.tier as SubscriptionTier);
          console.log('[VocaHire][Results] Subscription tier:', data.tier);
        }
        
      } catch (err) {
        console.error('[VocaHire][Results] Failed to fetch feedback:', err);
        setError(err instanceof Error ? err.message : 'Failed to fetch feedback data');
      } finally {
        setIsLoading(false);
      }
    };

    fetchFeedback();
  }, [sessionId]);

  // Handle loading state
  if (isLoading) {
    console.log('[VocaHire][Results] Loading feedback...');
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
    console.error('[VocaHire][Results] Error or missing feedback:', error);
    return (
      <>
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
      <>
        {/* Persistent Feedback Button */}
        <button
          type="button"
          aria-label="Give Feedback"
          onClick={() => {
            setShowFeedbackModal(true);
            window?.vh_analytics?.track?.('feedback_button_clicked', { page: 'interview_results', sessionId });
          }}
          style={{
            position: 'fixed',
            bottom: 32,
            right: 32,
            zIndex: 50,
            background: '#2563eb',
            color: 'white',
            borderRadius: '50%',
            width: 56,
            height: 56,
            boxShadow: '0 2px 8px rgba(0,0,0,0.15)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: 28,
            border: 'none',
            cursor: 'pointer'
          }}
        >
          <span role="img" aria-label="Feedback">💬</span>
        </button>
        {/* Feedback Modal */}
        <FeedbackModal
          open={showFeedbackModal}
          onClose={() => setShowFeedbackModal(false)}
          sessionId={sessionId}
        />
      </>
      </>
    );

  }

  console.log('[VocaHire][Results] Rendering feedback summary for session:', sessionId);
  return (
    <>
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
      {/* Persistent Feedback Button */}
      <button
        type="button"
        aria-label="Give Feedback"
        onClick={() => {
          setShowFeedbackModal(true);
          window?.vh_analytics?.track?.('feedback_button_clicked', { page: 'interview_results', sessionId });
        }}
        style={{
          position: 'fixed',
          bottom: 32,
          right: 32,
          zIndex: 50,
          background: '#2563eb',
          color: 'white',
          borderRadius: '50%',
          width: 56,
          height: 56,
          boxShadow: '0 2px 8px rgba(0,0,0,0.15)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: 28,
          border: 'none',
          cursor: 'pointer'
        }}
      >
        <span role="img" aria-label="Feedback">💬</span>
      </button>
      {/* Feedback Modal */}
      <FeedbackModal
        open={showFeedbackModal}
        onClose={() => setShowFeedbackModal(false)}
        sessionId={sessionId}
      />
    </>
  );
}