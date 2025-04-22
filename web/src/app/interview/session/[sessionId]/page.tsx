"use client";

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { useSession } from 'next-auth/react';
import Link from 'next/link';
import { WebSocketAudioService, ConnectionState } from '@/utils/websocketAudio';
import { InterviewSession, TranscriptChunk } from '@/types/session';
import AudioVisualizer from '@/components/AudioVisualizer';

/**
 * Interview Session Page
 */
export default function InterviewSessionPage() {
  // Router and session hooks
  const router = useRouter();
  const { sessionId } = useParams();
  const { data: session, status } = useSession();
  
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
  const [audioReady, setAudioReady] = useState(false);
  const wsService = useRef<WebSocketAudioService | null>(null);
  
  // Transcription state
  const [transcriptChunks, setTranscriptChunks] = useState<TranscriptChunk[]>([]);
  const [currentTranscript, setCurrentTranscript] = useState<string>('');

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
      } catch (error) {
        console.error('Error fetching session:', error);
        setError('Failed to load interview session. Please try again.');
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
        console.log('WebSocket connection state:', state);
      },
      onTranscriptReceived: (transcript: TranscriptChunk) => {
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
        console.error('WebSocket error:', error);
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
  const handleAudioData = useCallback((audioBlob: Blob) => {
    if (wsService.current && wsService.current.getConnectionState() === ConnectionState.STREAMING) {
      // This handling is done internally by the WebSocketAudioService now
    }
  }, []);

  // Start interview recording
  const startInterview = useCallback(async () => {
    if (!wsService.current || !interviewSession) return;
    
    try {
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
      
      if (!updateResponse.ok) {
        throw new Error('Failed to update session status');
      }
      
      // Connect to WebSocket
      await wsService.current.connect();
      
      // Start recording when connection is established
      const startRecordingInterval = setInterval(() => {
        if (wsService.current?.getConnectionState() === ConnectionState.JOINED_SESSION) {
          clearInterval(startRecordingInterval);
          
          // Start recording
          wsService.current.startRecording();
          setIsRecording(true);
          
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
      console.error('Error starting interview:', error);
      setError(`Failed to start interview: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }, [interviewSession]);

  // Stop interview recording
  const stopInterview = useCallback(async () => {
    if (!wsService.current || !interviewSession || !isRecording) return;
    
    try {
      // Stop recording
      wsService.current.stopRecording();
      setIsRecording(false);
      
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
      
      if (!updateResponse.ok) {
        throw new Error('Failed to update session status');
      }
      
      // Disconnect WebSocket
      wsService.current.disconnect();
      
      // Update the session with feedback ID
      const feedbackResponse = await fetch(`/api/feedback/${interviewSession.id}`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
      });
      
      if (feedbackResponse.ok) {
        // Link feedback to session
        await fetch(`/api/sessions/${interviewSession.id}`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            feedbackId: interviewSession.id // Using same ID for simplicity in MVP
          }),
        });
      }
      
      // Navigate to results page
      router.push(`/interview/results/${interviewSession.id}`);
    } catch (error) {
      console.error('Error stopping interview:', error);
      setError(`Failed to stop interview: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }, [interviewSession, isRecording, elapsedTime, transcriptChunks.length]);

  // Format time as MM:SS
  const formatTime = useCallback((seconds: number): string => {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return `${minutes.toString().padStart(2, '0')}:${remainingSeconds.toString().padStart(2, '0')}`;
  }, []);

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
  );
}
