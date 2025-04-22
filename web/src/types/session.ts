/**
<<<<<<< HEAD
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
=======
 * VocaHire shared session & WebSocket types
 * -----------------------------------------
 * These type declarations are consumed by multiple pages, utilities,
 * and API routes throughout the web code‑base.  Keep them in sync with
 * the backend schema, but feel free to add optional fields as the API
 * evolves – nothing here should break the frontend if extra data
 * arrives from the server.
 */

/* ------------------------------------------------------------------ */
/*  Basic interview‑flow enums & primitives                            */
/* ------------------------------------------------------------------ */

/**
 * Enumerates the possible mock interview scenarios a user can start.
 */
export type InterviewType =
  | 'general'
  | 'technical'
  | 'behavioral'
  | 'leadership';

/**
 * Lifecycle states for an interview session record.
 */
export type SessionStatus =
  | 'scheduled'
  | 'in_progress'
  | 'completed'
  | 'canceled';

/* ------------------------------------------------------------------ */
/*  REST & router‑level DTOs                                           */
/* ------------------------------------------------------------------ */

/**
 * Payload required by POST /api/sessions when creating
 * a brand‑new interview session.
 */
export interface SessionMetadata {
  /** Selected scenario type */
  type: InterviewType;

  /** Optional job title the user is preparing for */
  jobTitle?: string;

  /** Optional company name the user is targeting */
  company?: string;
}

/**
 * A minimal representation of an interview session as returned
 * by the backend.  Extend/align with the Prisma schema when needed.
 */
export interface InterviewSession {
  id: string;
  type: InterviewType;
  status: SessionStatus;
  createdAt: string;        // ISO‑8601
  updatedAt?: string;       // ISO‑8601
  jobTitle?: string;
  company?: string;
  feedbackId?: string;
  startTime: string;
  duration?: number;
  endTime?: string;
  userId?: string;
}

/**
 * Standard JSON response structure used by several API endpoints.
 */
export interface SessionResponse {
  success: boolean;
  data?: {
    id: string;
    // extend with extra fields when backend returns more
  };
  error?: string;
}

/* ------------------------------------------------------------------ */
/*  Real‑time WebSocket streaming types                               */
/* ------------------------------------------------------------------ */

/**
 * One chunk of transcription text streamed back from
 * the transcription service.
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf
 */
export interface TranscriptChunk {
  text: string;
  isFinal: boolean;
<<<<<<< HEAD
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
=======
  timestamp: number; // epoch ms
}

/**
 * Shape of messages exchanged over the WebSocket connection
 * during a live interview session.  Keep optional for flexibility.
 */
export interface WebSocketMessage {
  type:
    | 'auth'
    | 'join-session'
    | 'leave-session'
    | 'start-stream'
    | 'end-stream'
    | 'transcript'
    | 'error';

  // common, optional properties
  status?: 'success' | 'error';
  token?: string;
  sessionId?: string;
  userRole?: string;
  text?: string;
  isFinal?: boolean;
  timestamp?: number;
  message?: string;
}
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf
