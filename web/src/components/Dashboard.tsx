'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
<<<<<<< HEAD
import { InterviewSession, InterviewType, SessionStatus } from '@/types/session';
import { SessionFeedback } from '@/types/feedback';
=======
import { InterviewSession, InterviewType, SessionStatus } from '../types/session';
import { SessionFeedback } from '../types/feedback';
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf

// Define a badge component for displaying session status
const StatusBadge = ({ status }: { status: SessionStatus }) => {
  const statusConfig = {
    scheduled: { color: 'bg-blue-100 text-blue-800', label: 'Scheduled' },
    in_progress: { color: 'bg-yellow-100 text-yellow-800', label: 'In Progress' },
    completed: { color: 'bg-green-100 text-green-800', label: 'Completed' },
    canceled: { color: 'bg-gray-100 text-gray-800', label: 'Canceled' }
  };

  const config = statusConfig[status];
  return (
    <span className={`px-2 py-1 rounded-full text-xs font-medium ${config.color}`}>
      {config.label}
    </span>
  );
};

// Define a component for formatting the date
const FormattedDate = ({ dateString }: { dateString: string }) => {
  const date = new Date(dateString);
  return (
    <time dateTime={dateString}>
      {date.toLocaleDateString()} at {date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
    </time>
  );
};

const Dashboard = () => {
  const [sessions, setSessions] = useState<InterviewSession[]>([]);
  const [sessionScores, setSessionScores] = useState<Record<string, number>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchSessions = async () => {
      setIsLoading(true); // Set loading true at the start
      setError(null);
      try {
        const response = await fetch('/api/sessions');
        if (!response.ok) {
          // Consider adding more specific error handling based on response if needed
          throw new Error(`HTTP error! status: ${response.status}`);
        }
        const data = await response.json();
        setSessions(Array.isArray(data) ? data : []);
      } catch (e) {
        console.error("Failed to fetch sessions:", e);
        setError(e instanceof Error ? e.message : 'An unknown error occurred');
      } finally {
        setIsLoading(false); // Set loading false when done
      }
    };

    fetchSessions();
  }, []); // Empty dependency array ensures this runs only once on mount

  // Fetch feedback scores for completed sessions
  useEffect(() => {
    const fetchScores = async () => {
      if (!sessions.length) return;
      
      // Filter for completed sessions that have a feedbackId
      const completedSessions = sessions.filter(
        session => session.status === 'completed' && session.feedbackId
      );
      
      if (!completedSessions.length) return;
      
      // Fetch feedback for each completed session
      const scores: Record<string, number> = {};
      
      await Promise.all(
        completedSessions.map(async (session) => {
          try {
            const response = await fetch(`/api/feedback/${session.id}`);
            if (response.ok) {
              const feedback: SessionFeedback = await response.json();
              scores[session.id] = feedback.overall.score;
            }
          } catch (error) {
            console.error(`Failed to fetch feedback for session ${session.id}:`, error);
          }
        })
      );
      
      setSessionScores(scores);
    };
    
    fetchScores();
  }, [sessions]);

  // Force fetch scores when a new session completes
  useEffect(() => {
    // Subscribe to session status changes
    const checkForNewCompletedSessions = () => {
      const completedSessionIds = sessions
        .filter(session => session.status === 'completed' && session.feedbackId)
        .map(session => session.id);
        
      // Check if there are completed sessions without scores
      const missingSessions = completedSessionIds.filter(id => !sessionScores[id]);
      
      if (missingSessions.length > 0) {
        // Fetch missing scores
        Promise.all(
          missingSessions.map(async (sessionId) => {
            try {
              const response = await fetch(`/api/feedback/${sessionId}`);
              if (response.ok) {
                const feedback = await response.json();
                setSessionScores(prev => ({
                  ...prev,
                  [sessionId]: feedback.overall.score
                }));
              }
            } catch (error) {
              console.error(`Failed to fetch feedback for session ${sessionId}:`, error);
            }
          })
        );
      }
    };

    checkForNewCompletedSessions();
  }, [sessions, sessionScores]);

  // Format interview type for display
  const formatInterviewType = (type: InterviewType) => {
    return type.charAt(0).toUpperCase() + type.slice(1) + ' Interview';
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="sm:flex sm:items-center sm:justify-between">
        <h2 className="text-2xl font-bold text-gray-900">Your Interview Dashboard</h2>
        <Link href="/interview/new">
          <button className="mt-3 sm:mt-0 inline-flex items-center px-4 py-2 border border-transparent 
          rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 
          focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500">
            <svg className="-ml-1 mr-2 h-5 w-5" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M10 5a1 1 0 011 1v3h3a1 1 0 110 2h-3v3a1 1 0 11-2 0v-3H6a1 1 0 110-2h3V6a1 1 0 011-1z" clipRule="evenodd" />
            </svg>
            Start New Interview
          </button>
        </Link>
      </div>

      <div className="mt-8">
        <h3 className="text-lg font-medium text-gray-900 mb-4">Your Interview Sessions</h3>
        
        {isLoading ? (
          <div className="animate-pulse space-y-4">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="bg-white shadow overflow-hidden sm:rounded-md p-4">
                <div className="h-4 bg-gray-200 rounded w-1/4 mb-2"></div>
                <div className="h-4 bg-gray-200 rounded w-1/2 mb-2"></div>
                <div className="h-4 bg-gray-200 rounded w-1/3"></div>
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="bg-red-50 border-l-4 border-red-400 p-4">
            <div className="flex">
              <div className="flex-shrink-0">
                <svg className="h-5 w-5 text-red-400" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                </svg>
              </div>
              <div className="ml-3">
                <p className="text-sm text-red-700">Failed to load interview sessions: {error}</p>
              </div>
            </div>
          </div>
        ) : sessions.length === 0 ? (
          <div className="bg-white shadow overflow-hidden sm:rounded-md p-6 text-center">
            <svg className="mx-auto h-12 w-12 text-gray-400" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
            </svg>
            <h3 className="mt-2 text-sm font-medium text-gray-900">No interviews yet</h3>
            <p className="mt-1 text-sm text-gray-500">Get started by scheduling your first interview practice session.</p>
            <div className="mt-6">
              <Link href="/interview/new">
                <button className="inline-flex items-center px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700">
                  <svg className="-ml-1 mr-2 h-5 w-5" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M10 5a1 1 0 011 1v3h3a1 1 0 110 2h-3v3a1 1 0 11-2 0v-3H6a1 1 0 110-2h3V6a1 1 0 011-1z" clipRule="evenodd" />
                  </svg>
                  Start New Interview
                </button>
              </Link>
            </div>
          </div>
        ) : (
          <div className="bg-white shadow overflow-hidden sm:rounded-md">
            <ul className="divide-y divide-gray-200">
              {sessions.map((session) => (
                <li key={session.id}>
                  <div className="px-4 py-4 sm:px-6">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center">
                        <p className="text-sm font-medium text-blue-600 truncate">
                          {formatInterviewType(session.type)}
                          {session.jobTitle && ` for ${session.jobTitle}`}
                          {session.company && ` at ${session.company}`}
                        </p>
                        <div className="flex items-center ml-2">
                          <StatusBadge status={session.status} />
                          {session.status === 'completed' && sessionScores[session.id] && (
                            <div className="ml-2 px-2 py-1 rounded-full text-xs font-medium bg-indigo-100 text-indigo-800 flex items-center">
                              <svg className="w-3 h-3 mr-1" fill="currentColor" viewBox="0 0 20 20" xmlns="http://www.w3.org/2000/svg">
                                <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z"></path>
                              </svg>
                              <span>Score: {sessionScores[session.id]}</span>
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="ml-2 flex-shrink-0 flex">
                        {session.status === 'completed' ? (
                          <Link href={`/interview/results/${session.id}`}>
                            <button className="inline-flex items-center px-3 py-1 border border-transparent text-sm leading-5 font-medium rounded-md text-white bg-indigo-600 hover:bg-indigo-500 focus:outline-none focus:border-indigo-700 focus:shadow-outline-indigo active:bg-indigo-700 transition ease-in-out duration-150">
                              <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                              </svg>
                              View Results
                            </button>
                          </Link>
                        ) : session.status === 'in_progress' ? (
                          <Link href={`/interview/session/${session.id}`}>
                            <button className="inline-flex items-center px-3 py-1 border border-transparent text-sm leading-5 font-medium rounded-md text-white bg-green-600 hover:bg-green-500 focus:outline-none focus:border-green-700 focus:shadow-outline-green active:bg-green-700 transition ease-in-out duration-150">
                              Continue
                            </button>
                          </Link>
                        ) : session.status === 'scheduled' ? (
                          <Link href={`/interview/session/${session.id}`}>
                            <button className="inline-flex items-center px-3 py-1 border border-transparent text-sm leading-5 font-medium rounded-md text-white bg-blue-600 hover:bg-blue-500 focus:outline-none focus:border-blue-700 focus:shadow-outline-blue active:bg-blue-700 transition ease-in-out duration-150">
                              Start
                            </button>
                          </Link>
                        ) : null}
                      </div>
                    </div>
                    <div className="mt-2 sm:flex sm:justify-between">
                      <div className="sm:flex sm:space-x-4">
                        <div className="mt-2 flex items-center text-sm text-gray-500 sm:mt-0">
                          <svg className="flex-shrink-0 mr-1.5 h-5 w-5 text-gray-400" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor">
                            <path fillRule="evenodd" d="M6 2a1 1 0 00-1 1v1H4a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V6a2 2 0 00-2-2h-1V3a1 1 0 10-2 0v1H7V3a1 1 0 00-1-1zm0 5a1 1 0 000 2h8a1 1 0 100-2H6z" clipRule="evenodd" />
                          </svg>
                          <FormattedDate dateString={session.startTime} />
                        </div>
                        {session.duration && (
                          <div className="mt-2 flex items-center text-sm text-gray-500 sm:mt-0">
                            <svg className="flex-shrink-0 mr-1.5 h-5 w-5 text-gray-400" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor">
                              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-12a1 1 0 10-2 0v4a1 1 0 00.293.707l2.828 2.829a1 1 0 101.415-1.415L11 9.586V6z" clipRule="evenodd" />
                            </svg>
                            {Math.floor(session.duration / 60)}:{String(session.duration % 60).padStart(2, '0')} mins
                          </div>
                        )}
                      </div>
                      {session.status === 'completed' && session.feedbackId && (
                        <div className="mt-2 sm:mt-0 flex items-center">
                          <div className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
                            <svg className="w-3 h-3 mr-1" fill="currentColor" viewBox="0 0 20 20" xmlns="http://www.w3.org/2000/svg">
                              <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd"></path>
                            </svg>
                            Feedback Available
                          </div>
                          {sessionScores[session.id] && (
                            <div className="ml-2 flex items-center text-sm font-medium text-indigo-600">
                              <svg className="w-4 h-4 mr-1" fill="currentColor" viewBox="0 0 20 20" xmlns="http://www.w3.org/2000/svg">
                                <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z"></path>
                              </svg>
                              Overall Score: {sessionScores[session.id]}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
};

export default Dashboard;