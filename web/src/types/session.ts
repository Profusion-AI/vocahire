/**
 * Types for interview sessions and related functionality
 */

/**
 * Interview types
 */
export type InterviewType = 'general' | 'technical' | 'behavioral' | 'leadership';

/**
 * Session status types
 */
export type SessionStatus = 'scheduled' | 'in_progress' | 'completed' | 'canceled';

/**
 * Interview session data
 */
export interface InterviewSession {
  id: string;
  userId: string;
  type: InterviewType;
  jobTitle?: string;
  company?: string;
  startTime: string;
  endTime?: string;
  duration?: number; // in seconds
  status: SessionStatus;
  transcriptAvailable: boolean;
  transcriptUrl?: string;
  feedbackId?: string;
}

/**
 * WebSocket message types
 */
export interface WebSocketMessage {
  type: string;
  status?: 'success' | 'error' | 'pending';
  message?: string;
  sessionId?: string;
  userRole?: string;
  token?: string;
  timestamp?: number;
  isFinal?: boolean;
  text?: string;
}

/**
 * Transcript chunk from real-time transcription
 */
export interface TranscriptChunk {
  text: string;
  isFinal: boolean;
  timestamp: number;
}

/**
 * WebSocket connection configuration
 */
export interface WebSocketConfig {
  serverUrl: string;
  sessionId: string;
  token: string;
}

/**
 * Interview recording state
 */
export interface RecordingState {
  isRecording: boolean;
  elapsedTime: number;
  hasStarted: boolean;
  isPaused: boolean;
  startTime?: number;
}

/**
 * Session metadata for creating a new session
 */
export interface SessionMetadata {
  type: InterviewType;
  jobTitle?: string;
  company?: string;
}

/**
 * API response for session operations
 */
export interface SessionResponse {
  success: boolean;
  data?: InterviewSession;
  error?: string;
  details?: any;
}

/**
 * Format for storing transcript in the database
 */
export interface TranscriptData {
  sessionId: string;
  userId: string;
  transcript: string;
  chunks: TranscriptChunk[];
  createdAt: string;
  updatedAt: string;
}