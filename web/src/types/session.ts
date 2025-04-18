/**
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
 */
export interface TranscriptChunk {
  text: string;
  isFinal: boolean;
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
