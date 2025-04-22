/**
 * Type definitions for the Speech-to-Text Transcription Service
 */

import { BaseJobRequest, JobResponse, JobStatus, WordTiming, PauseTiming } from './common';

// WebSocket message types
export type TranscriptionMessageType = 'start' | 'transcript' | 'error';

// Start transcription message (client -> server)
export interface TranscriptionStartMessage {
  type: 'start';
  session_id: string;
  language: string;
  metadata: {
    user_id: string;
    [key: string]: any;
  };
}

// Transcript response message (server -> client)
export interface TranscriptionResponseMessage {
  type: 'transcript';
  session_id: string;
  text: string;
  is_final: boolean;
  timestamp: number;
}

// Error message (server -> client)
export interface TranscriptionErrorMessage {
  type: 'error';
  message: string;
  code: number;
}

// Union type for all transcription WebSocket messages
export type TranscriptionMessage = 
  | TranscriptionStartMessage 
  | TranscriptionResponseMessage 
  | TranscriptionErrorMessage;

// REST API interfaces

// Request to create a transcription job
export interface TranscriptionJobRequest extends BaseJobRequest {
  file_url: string;
  language: string;
}

// Response for a transcription job creation
export interface TranscriptionJobCreationResponse extends JobResponse {
  // Just the base fields
}

// Pacing information
export interface PacingInfo {
  words_per_minute: number;
  pauses: PauseTiming[];
}

// Complete transcription result
export interface TranscriptionResult extends JobResponse {
  transcript: string;
  words: WordTiming[];
  filler_words: string[];
  pacing: PacingInfo;
}

// Webhook callback payload for transcription completion
export interface TranscriptionWebhookPayload {
  job_id: string;
  status: JobStatus;
  transcript?: string;
  words?: WordTiming[];
  filler_words?: string[];
  pacing?: PacingInfo;
  error?: string;
  timestamp: number;
<<<<<<< HEAD
}
=======
}
export type { WordTiming, PauseTiming }; // Use export type for isolatedModules compatibility
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf
