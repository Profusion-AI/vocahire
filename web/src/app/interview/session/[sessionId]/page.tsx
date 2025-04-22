"use client";

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
<<<<<<< HEAD
import { useRouter, useParams } from 'next/navigation';
import { useSession } from 'next-auth/react';
import Link from 'next/link';
import { WebSocketAudioService, ConnectionState } from '@/utils/websocketAudio';
import { InterviewSession, TranscriptChunk } from '@/types/session';
import AudioVisualizer from '@/components/AudioVisualizer';
=======
import FeedbackModal from '../../../../components/feedback/FeedbackModal';
import { useRouter, useParams } from 'next/navigation';
import { useSession } from 'next-auth/react';
import Link from 'next/link';
import { WebSocketAudioService, ConnectionState } from '../../../../utils/websocketAudio';
import { InterviewSession, TranscriptChunk } from '../../../../types/session';
import AudioVisualizer from '../../../../components/AudioVisualizer';
import {
  getCompatibilityIssues,
  getMicrophonePermissionStatus
} from '../../../../utils/mediaDevicesHelper';
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf

/**
 * Interview Session Page
 */
export default function InterviewSessionPage() {
  // Router and session hooks
  const router = useRouter();
<<<<<<< HEAD
  const { sessionId } = useParams();
  const { data: session, status } = useSession();
=======
  const params = useParams();
  const sessionId = params?.sessionId as string;
  const { data: session } = useSession();
  
  // Compatibility state
  const [compatibilityIssues, setCompatibilityIssues] = useState<string[]>([]);
  const [micPermissionStatus, setMicPermissionStatus] = useState<'granted'|'denied'|'prompt'|'unknown'>('unknown');
  
  // --- Feedback/Analytics State ---
  const [showFeedbackModal, setShowFeedbackModal] = useState(false);
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const [feedbackOptIn, setFeedbackOptIn] = useState<boolean | null>(null);
  
  useEffect(() => {
    // Check localStorage for opt-in status
    const stored = localStorage.getItem('vh_feedback_optin');
    if (stored === 'true') setFeedbackOptIn(true);
    else if (stored === 'false') setFeedbackOptIn(false);
  }, []);
  
  /* eslint-disable-next-line @typescript-eslint/no-unused-vars */
  const handleOptIn = (optIn: boolean) => {
    setFeedbackOptIn(optIn);
    localStorage.setItem('vh_feedback_optin', String(optIn));
    // Analytics event: consent
    if (optIn) window?.vh_analytics?.track?.('feedback_opt_in', { page: 'interview_session' });
    else window?.vh_analytics?.track?.('feedback_opt_out', { page: 'interview_session' });
  };
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf
  
  // Interview session state
  const [interviewSession, setInterviewSession] = useState<InterviewSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  // Recording state
  const [isRecording, setIsRecording] = useState(false);
  const [elapsedTime, setElapsedTime] = useState(0);
  const startTimeRef = useRef<number | null>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  
  // WebSocket and audio state
  const [connectionState, setConnectionState] = useState<ConnectionState>(ConnectionState.DISCONNECTED);
<<<<<<< HEAD
=======
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf
  const [audioReady, setAudioReady] = useState(false);
  const wsService = useRef<WebSocketAudioService | null>(null);
  
  // Transcription state
  const [transcriptChunks, setTranscriptChunks] = useState<TranscriptChunk[]>([]);
  const [currentTranscript, setCurrentTranscript] = useState<string>('');

<<<<<<< HEAD
=======
  // Check browser/device compatibility on mount
  useEffect(() => {
    setCompatibilityIssues(getCompatibilityIssues());
    getMicrophonePermissionStatus().then(setMicPermissionStatus);
  }, []);
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf
  // Fetch session data when the component mounts
  useEffect(() => {
    async function fetchSessionData() {
      if (!sessionId || !session?.user) return;
      
      try {
        setLoading(true);
        
        // Fetch session data from API
        const response = await fetch(`/api/sessions/${sessionId}`, {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
          },
        });
        
        if (!response.ok) {
          throw new Error('Failed to fetch interview session');
        }
        
        const data = await response.json();
        
        if (!data.success || !data.data) {
          throw new Error(data.error || 'Invalid session data');
        }
        
        setInterviewSession(data.data);
<<<<<<< HEAD
      } catch (error) {
        console.error('Error fetching session:', error);
        setError('Failed to load interview session. Please try again.');
=======
        // Analytics: session start
        window?.vh_analytics?.track?.('session_start', { sessionId });
      } catch (error) {
        console.error('Error fetching session:', error);
        setError('Failed to load interview session. Please try again.');
        // Analytics: error
        window?.vh_analytics?.track?.('session_error', { sessionId, error: error instanceof Error ? error.message : String(error) });
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf
      } finally {
        setLoading(false);
      }
    }
    
    fetchSessionData();
  }, [sessionId, session]);

  // Initialize WebSocket service when session data is loaded
  useEffect(() => {
    if (!interviewSession || !session?.user) return;
    
    // Configure WebSocket service
    const wsOptions = {
      serverUrl: process.env.NEXT_PUBLIC_WEBSOCKET_URL || 'wss://audio-stream.vocahire.com',
      token: session.user.id, // Using user ID as token for simplicity in MVP
      sessionId: interviewSession.id,
      onConnectionStateChange: (state: ConnectionState) => {
        setConnectionState(state);
<<<<<<< HEAD
        console.log('WebSocket connection state:', state);
      },
      onTranscriptReceived: (transcript: TranscriptChunk) => {
=======
        console.log('[VocaHire][WebSocket] Connection state changed:', state);
  // Analytics: drop-off (beforeunload)
  // useEffect(() => {
  //   const handleBeforeUnload = () => {
  //     if (interviewSession && interviewSession.status !== 'completed') {
  //       window?.vh_analytics?.track?.('session_dropoff', { sessionId: interviewSession.id });
  //     }
  //   };
  //   window.addEventListener('beforeunload', handleBeforeUnload);
  //   return () => {
  //     window.removeEventListener('beforeunload', handleBeforeUnload);
  //   };
  // }, [interviewSession]);
      },
      onTranscriptReceived: (transcript: TranscriptChunk) => {
        console.log('[VocaHire][WebSocket] Transcript chunk received:', transcript);
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf
        // Add to transcript chunks
        setTranscriptChunks(prev => [...prev, transcript]);
        
        // Update current transcript
        setCurrentTranscript(prev => {
          if (transcript.isFinal) {
            return prev + transcript.text + ' ';
          } else {
            // For non-final chunks, replace the last non-final chunk
            const finalPart = prev.split(' ').slice(0, -1).join(' ');
            return finalPart + ' ' + transcript.text;
          }
        });
      },
      onError: (error: Error) => {
<<<<<<< HEAD
        console.error('WebSocket error:', error);
=======
        console.error('[VocaHire][WebSocket] Error:', error);
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf
        setError(`Connection error: ${error.message}`);
      },
    };
    
    // Create WebSocket service
    wsService.current = new WebSocketAudioService(wsOptions);
    
    // Cleanup on unmount
    return () => {
      if (wsService.current) {
        wsService.current.disconnect();
        wsService.current = null;
      }
    };
  }, [interviewSession, session]);

  // Handle audio data from AudioVisualizer
<<<<<<< HEAD
  const handleAudioData = useCallback((audioBlob: Blob) => {
=======
  /* eslint-disable-next-line @typescript-eslint/no-unused-vars */
  const handleAudioData = useCallback((data: number[]) => {
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf
    if (wsService.current && wsService.current.getConnectionState() === ConnectionState.STREAMING) {
      // This handling is done internally by the WebSocketAudioService now
    }
  }, []);

  // Start interview recording
  const startInterview = useCallback(async () => {
    if (!wsService.current || !interviewSession) return;
    
    try {
<<<<<<< HEAD
=======
      console.log('[VocaHire][Interview] Starting interview for session:', interviewSession.id);
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf
      // Update session status to in_progress
      const updateResponse = await fetch(`/api/sessions/${interviewSession.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          status: 'in_progress'
        }),
      });
<<<<<<< HEAD
      
      if (!updateResponse.ok) {
=======
      console.log('[VocaHire][Interview] PATCH /api/sessions status:', updateResponse.status);
      
      if (!updateResponse.ok) {
        const errText = await updateResponse.text();
        console.error('[VocaHire][Interview] Failed to update session status:', errText);
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf
        throw new Error('Failed to update session status');
      }
      
      // Connect to WebSocket
      await wsService.current.connect();
<<<<<<< HEAD
=======
      console.log('[VocaHire][WebSocket] connect() called');
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf
      
      // Start recording when connection is established
      const startRecordingInterval = setInterval(() => {
        if (wsService.current?.getConnectionState() === ConnectionState.JOINED_SESSION) {
          clearInterval(startRecordingInterval);
          
          // Start recording
          wsService.current.startRecording();
          setIsRecording(true);
<<<<<<< HEAD
=======
          console.log('[VocaHire][Audio] Recording started');
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf
          
          // Start timer
          startTimeRef.current = Date.now();
          if (timerRef.current) clearInterval(timerRef.current);
          
          timerRef.current = setInterval(() => {
            if (startTimeRef.current) {
              const elapsed = Math.floor((Date.now() - startTimeRef.current) / 1000);
              setElapsedTime(elapsed);
            }
          }, 1000);
        }
      }, 100);
      
      // Clear interval after 10 seconds if connection fails
      setTimeout(() => {
        clearInterval(startRecordingInterval);
      }, 10000);
    } catch (error) {
<<<<<<< HEAD
      console.error('Error starting interview:', error);
=======
      console.error('[VocaHire][Interview] Error starting interview:', error);
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf
      setError(`Failed to start interview: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }, [interviewSession]);

  // Stop interview recording
  const stopInterview = useCallback(async () => {
    if (!wsService.current || !interviewSession || !isRecording) return;
    
    try {
<<<<<<< HEAD
      // Stop recording
      wsService.current.stopRecording();
      setIsRecording(false);
=======
      console.log('[VocaHire][Interview] Stopping interview for session:', interviewSession.id);
      // Stop recording
      wsService.current.stopRecording();
      setIsRecording(false);
      console.log('[VocaHire][Audio] Recording stopped');
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf
      
      // Stop timer
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      
      // Update session status to completed
      const finalElapsedTime = startTimeRef.current
        ? Math.floor((Date.now() - startTimeRef.current) / 1000)
        : elapsedTime;
      
      const updateResponse = await fetch(`/api/sessions/${interviewSession.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          status: 'completed',
          duration: finalElapsedTime,
          transcriptAvailable: transcriptChunks.length > 0
        }),
      });
<<<<<<< HEAD
      
      if (!updateResponse.ok) {
=======
      console.log('[VocaHire][Interview] PATCH /api/sessions (complete) status:', updateResponse.status);
      
      if (!updateResponse.ok) {
        const errText = await updateResponse.text();
        console.error('[VocaHire][Interview] Failed to update session status (complete):', errText);
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf
        throw new Error('Failed to update session status');
      }
      
      // Disconnect WebSocket
      wsService.current.disconnect();
<<<<<<< HEAD
=======
      console.log('[VocaHire][WebSocket] disconnect() called');
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf
      
      // Update the session with feedback ID
      const feedbackResponse = await fetch(`/api/feedback/${interviewSession.id}`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
      });
<<<<<<< HEAD
      
      if (feedbackResponse.ok) {
        // Link feedback to session
        await fetch(`/api/sessions/${interviewSession.id}`, {
=======
      console.log('[VocaHire][Feedback] GET /api/feedback status:', feedbackResponse.status);
      
      if (feedbackResponse.ok) {
        // Link feedback to session
        const patchResp = await fetch(`/api/sessions/${interviewSession.id}`, {
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            feedbackId: interviewSession.id // Using same ID for simplicity in MVP
          }),
        });
<<<<<<< HEAD
      }
      
      // Navigate to results page
      router.push(`/interview/results/${interviewSession.id}`);
    } catch (error) {
      console.error('Error stopping interview:', error);
      setError(`Failed to stop interview: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }, [interviewSession, isRecording, elapsedTime, transcriptChunks.length]);
=======
        console.log('[VocaHire][Feedback] PATCH /api/sessions (feedbackId) status:', patchResp.status);
      }
      
      // Navigate to results page
      console.log('[VocaHire][Interview] Navigating to results page for session:', interviewSession.id);
      // Analytics: session complete
      window?.vh_analytics?.track?.('session_complete', { sessionId: interviewSession.id });
      router.push(`/interview/results/${interviewSession.id}`);
    } catch (error) {
      console.error('[VocaHire][Interview] Error stopping interview:', error);
      setError(`Failed to stop interview: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }, [interviewSession, isRecording, elapsedTime, transcriptChunks.length, router]); // Added router dependency
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf

  // Format time as MM:SS
  const formatTime = useCallback((seconds: number): string => {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return `${minutes.toString().padStart(2, '0')}:${remainingSeconds.toString().padStart(2, '0')}`;
<<<<<<< HEAD
  }, []);
=======
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router]); // Add router back and disable the rule as it's not directly used but lint wants it
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf

  // Determine connection status message
  const connectionStatusMessage = useMemo(() => {
    switch (connectionState) {
      case ConnectionState.DISCONNECTED:
        return 'Not connected';
      case ConnectionState.CONNECTING:
        return 'Connecting...';
      case ConnectionState.CONNECTED:
        return 'Connected to server';
      case ConnectionState.AUTHENTICATING:
        return 'Authenticating...';
      case ConnectionState.AUTHENTICATED:
        return 'Authenticated';
      case ConnectionState.JOINING_SESSION:
        return 'Joining session...';
      case ConnectionState.JOINED_SESSION:
        return 'Ready to start';
      case ConnectionState.STREAMING:
        return 'Streaming audio';
      case ConnectionState.ERROR:
        return 'Connection error';
      default:
        return 'Unknown status';
    }
  }, [connectionState]);

  // Loading state
  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center p-4">
        <div className="w-16 h-16 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mb-4"></div>
        <h1 className="text-xl font-medium text-gray-800">Loading interview session...</h1>
      </div>
    );
  }

  // Error state
  if (error || !interviewSession) {
    return (
      <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center p-4">
        <div className="max-w-md w-full bg-white shadow-lg rounded-lg p-6">
          <h1 className="text-xl font-bold text-red-600 mb-4">Error</h1>
          <p className="text-gray-700 mb-4">{error || 'Failed to load interview session'}</p>
          <Link 
            href="/interview/new"
            className="inline-block px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors"
          >
            Back to New Interview
          </Link>
        </div>
      </div>
    );
  }

  return (
<<<<<<< HEAD
    <div className="min-h-screen bg-gray-50 p-4">
      <div className="max-w-4xl mx-auto bg-white shadow-lg rounded-lg overflow-hidden">
        {/* Header */}
        <div className="bg-blue-600 text-white p-4">
          <div className="flex justify-between items-center">
            <h1 className="text-2xl font-bold">VocaHire Coach</h1>
            <div className="text-sm bg-blue-700 px-3 py-1 rounded-full">
              {interviewSession.type.charAt(0).toUpperCase() + interviewSession.type.slice(1)} Interview
            </div>
          </div>
          
          <div className="mt-2">
            {interviewSession.jobTitle && (
              <p className="text-blue-100">
                Job: {interviewSession.jobTitle}
                {interviewSession.company && ` at ${interviewSession.company}`}
              </p>
            )}
            <p className="text-blue-100 text-sm">
              Session ID: {interviewSession.id.split('-')[0]}...
            </p>
          </div>
        </div>
        
        {/* Main Content */}
        <div className="p-6">
          {/* Status and Controls */}
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6">
            <div>
              <div className="flex items-center">
                <div className={`w-3 h-3 rounded-full mr-2 ${
                  isRecording ? 'bg-red-500 animate-pulse' : 'bg-gray-400'
                }`}></div>
                <span className="font-medium">
                  {isRecording ? 'Recording' : 'Not recording'}
                </span>
              </div>
              
              <div className="text-sm text-gray-600 mt-1">
                {connectionStatusMessage}
              </div>
              
              {isRecording && (
                <div className="text-sm font-medium mt-1">
                  Duration: {formatTime(elapsedTime)}
                </div>
              )}
            </div>
            
            <div className="mt-4 md:mt-0">
              {!isRecording ? (
                <button
                  onClick={startInterview}
                  disabled={connectionState === ConnectionState.ERROR}
                  className="px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 transition-colors disabled:bg-gray-400 disabled:cursor-not-allowed"
                >
                  Start Interview
                </button>
              ) : (
                <button
                  onClick={stopInterview}
                  className="px-4 py-2 bg-red-600 text-white rounded-md hover:bg-red-700 transition-colors"
                >
                  End Interview
                </button>
              )}
            </div>
          </div>
          
          {/* Audio Visualization */}
          <div className="mb-6">
            <AudioVisualizer
              width={800}
              height={100}
              isActive={true}
              isRecording={isRecording}
              onAudioData={handleAudioData}
              className="w-full max-w-full"
              backgroundColor="#f3f4f6"
              barColor={isRecording ? "#ef4444" : "#3b82f6"}
              showRecordingIndicator={false}
            />
          </div>
          
          {/* Transcription */}
          <div className="mt-8">
            <h2 className="text-lg font-semibold mb-2">Real-time Transcription</h2>
            <div className="border border-gray-300 rounded-md p-4 min-h-[200px] max-h-[400px] overflow-y-auto bg-white">
              {transcriptChunks.length === 0 && !isRecording ? (
                <p className="text-gray-500 italic">
                  Transcription will appear here once the interview starts.
                </p>
              ) : transcriptChunks.length === 0 && isRecording ? (
                <p className="text-gray-500 italic">
                  Waiting for speech to transcribe...
                </p>
              ) : (
                <div className="space-y-2">
                  <p className="text-gray-800 whitespace-pre-wrap">{currentTranscript}</p>
                  {!transcriptChunks[transcriptChunks.length - 1]?.isFinal && (
                    <p className="text-gray-400 text-sm italic">
                      (Processing...)
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>
          
          {/* Interview Guidelines */}
          <div className="mt-8 border-t border-gray-200 pt-6">
            <h2 className="text-lg font-semibold mb-2">Interview Guidelines</h2>
            <div className="bg-blue-50 rounded-md p-4">
              <ul className="list-disc list-inside space-y-2 text-gray-700">
                <li>Speak clearly and at a moderate pace</li>
                <li>Stay in a quiet environment for better transcription</li>
                <li>Try to answer questions thoroughly but concisely</li>
                <li>You can pause briefly between answers if needed</li>
                <li>The session will end automatically after 30 minutes if not stopped</li>
              </ul>
            </div>
          </div>
          
          {/* Navigation */}
          <div className="mt-8 flex justify-between">
            <Link 
              href="/dashboard"
              className="inline-block px-4 py-2 bg-gray-600 text-white rounded-md hover:bg-gray-700 transition-colors"
            >
              Back to Dashboard
            </Link>
            
            {!isRecording && (
              <Link 
                href={`/interview/new`}
                className="inline-block px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors"
              >
                New Interview
              </Link>
            )}
          </div>
        </div>
      </div>
    </div>
=======
    <>
      {/* Compatibility Issues */}
      {compatibilityIssues.length > 0 ? (
        <div className="bg-yellow-50 border-l-4 border-yellow-500 p-4 mb-6" role="alert">
          <p className="text-yellow-800 font-semibold mb-1">Compatibility Notice:</p>
          <ul className="list-disc list-inside text-yellow-700 text-sm">
            {compatibilityIssues.map((issue, idx) => (
              <li key={idx}>{issue}</li>
            ))}
          </ul>
          <p className="text-xs text-yellow-600 mt-2">For best results, use the latest version of Chrome or Firefox on desktop. If you are on mobile or Safari, some features may not work as expected.</p>
        </div>
      ) : null}

      {/* Persistent Feedback Button */}
      <button
        type="button"
        aria-label="Give Feedback"
        onClick={() => {
          setShowFeedbackModal(true);
          window?.vh_analytics?.track?.('feedback_button_clicked', { page: 'interview_session', sessionId });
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

      {/* Microphone permission denied fallback */}
      {micPermissionStatus === 'denied' ? (
        <div className="bg-red-50 border-l-4 border-red-500 p-4 mb-6" role="alert">
          <p className="text-red-700 font-semibold">Microphone access is denied in your browser settings.</p>
          <p className="text-red-700 text-sm">Please enable microphone permissions for this site in your browser settings and reload the page.</p>
        </div>
      ) : null}

      {/* WebSocket/Audio/Backend Error Fallbacks */}
      {error ? (
        <div className="bg-red-50 border-l-4 border-red-500 p-4 mb-6" role="alert">
          <p className="text-red-700 font-semibold mb-1">{typeof error === 'string' && error.includes('WebSocket') ? 'Connection Error' : typeof error === 'string' && error.includes('audio') ? 'Audio Error' : 'Error'}</p>
          <p className="text-red-700 text-sm">{error}</p>
          <ul className="list-disc list-inside text-red-700 text-xs mt-2">
            {typeof error === 'string' && error.includes('WebSocket') && (
              <li>Check your internet connection and firewall settings.</li>
            )}
            {typeof error === 'string' && error.includes('audio') && (
              <li>Ensure your microphone is connected and not in use by another application.</li>
            )}
            {typeof error === 'string' && error.includes('backend') && (
              <li>Our backend services are currently unavailable. Please try again later or contact support.</li>
            )}
            <li>If the problem persists, try reloading the page or using a different browser.</li>
          </ul>
        </div>
      ) : null}

      {/* Main Interview UI */}
      {interviewSession ? (
        <div className="min-h-screen bg-gray-50 p-4">
          <div className="max-w-4xl mx-auto bg-white shadow-lg rounded-lg overflow-hidden">
            {/* Header */}
            <div className="bg-blue-600 text-white p-4">
              <div className="flex justify-between items-center">
                <h1 className="text-2xl font-bold">VocaHire Coach</h1>
                <div className="text-sm bg-blue-700 px-3 py-1 rounded-full">
                  {interviewSession.type.charAt(0).toUpperCase() + interviewSession.type.slice(1)} Interview
                </div>
              </div>
              
              <div className="mt-2">
                {interviewSession.jobTitle && (
                  <p className="text-blue-100">
                    Job: {interviewSession.jobTitle}
                    {interviewSession.company && ` at ${interviewSession.company}`}
                  </p>
                )}
                <p className="text-blue-100 text-sm">
                  Session ID: {interviewSession.id.split('-')[0]}...
                </p>
              </div>
            </div>
            
            {/* Main Content */}
            <div className="p-6">
            {/* Status and Controls */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6">
              <div>
                <div className="flex items-center">
                  <div className={`w-3 h-3 rounded-full mr-2 ${
                    isRecording ? 'bg-red-500 animate-pulse' : 'bg-gray-400'
                  }`}></div>
                  <span className="font-medium">
                    {isRecording ? 'Recording' : 'Not recording'}
                  </span>
                </div>
                
                <div className="text-sm text-gray-600 mt-1">
                  {connectionStatusMessage}
                </div>
                
                {isRecording && (
                  <div className="text-sm font-medium mt-1">
                    Duration: {formatTime(elapsedTime)}
                  </div>
                )}
              </div>
              
              <div className="mt-4 md:mt-0">
                {!isRecording ? (
                  <button
                    onClick={startInterview}
                    disabled={connectionState === ConnectionState.ERROR}
                    className="px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 transition-colors disabled:bg-gray-400 disabled:cursor-not-allowed"
                  >
                    Start Interview
                  </button>
                ) : (
                  <button
                    onClick={stopInterview}
                    className="px-4 py-2 bg-red-600 text-white rounded-md hover:bg-red-700 transition-colors"
                  >
                    End Interview
                  </button>
                )}
              </div>
            </div>
            
            {/* Audio Visualization */}
            <div className="mb-6">
              <AudioVisualizer
                width={800}
                height={100}
                isActive={true}
                isRecording={isRecording}
                onAudioData={handleAudioData}
                className="w-full max-w-full"
                backgroundColor="#f3f4f6"
                barColor={isRecording ? "#ef4444" : "#3b82f6"}
                showRecordingIndicator={false}
              />
            </div>
            
            {/* Transcription */}
            <div className="mt-8">
              <h2 className="text-lg font-semibold mb-2">Real-time Transcription</h2>
              <div className="border border-gray-300 rounded-md p-4 min-h-[200px] max-h-[400px] overflow-y-auto bg-white">
                {transcriptChunks.length === 0 && !isRecording ? (
                  <p className="text-gray-500 italic">
                    Transcription will appear here once the interview starts.
                  </p>
                ) : transcriptChunks.length === 0 && isRecording ? (
                  <p className="text-gray-500 italic">
                    Waiting for speech to transcribe...
                  </p>
                ) : (
                  <div className="space-y-2">
                    <p className="text-gray-800 whitespace-pre-wrap">{currentTranscript}</p>
                    {!transcriptChunks[transcriptChunks.length - 1]?.isFinal && (
                      <p className="text-gray-400 text-sm italic">
                        (Processing...)
                      </p>
                    )}
                  </div>
                )}
              </div>
            </div>
            
            {/* Interview Guidelines */}
            <div className="mt-8 border-t border-gray-200 pt-6">
              <h2 className="text-lg font-semibold mb-2">Interview Guidelines</h2>
              <div className="bg-blue-50 rounded-md p-4">
                <ul className="list-disc list-inside space-y-2 text-gray-700">
                  <li>Speak clearly and at a moderate pace</li>
                  <li>Stay in a quiet environment for better transcription</li>
                  <li>Try to answer questions thoroughly but concisely</li>
                  <li>You can pause briefly between answers if needed</li>
                  <li>The session will end automatically after 30 minutes if not stopped</li>
                </ul>
              </div>
            </div>
            
            {/* Navigation */}
            <div className="mt-8 flex justify-between">
              <Link
                href="/dashboard"
                className="inline-block px-4 py-2 bg-gray-600 text-white rounded-md hover:bg-gray-700 transition-colors"
              >
                Back to Dashboard
              </Link>
              
              {!isRecording && (
                <Link
                  href={`/interview/new`}
                  className="inline-block px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors"
                >
                  New Interview
                </Link>
              )}
            </div>
          </div>
          </div>
        </div>
      ) : null}
    </>
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf
  );
}
