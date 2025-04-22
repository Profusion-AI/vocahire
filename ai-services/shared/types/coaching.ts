/**
 * Type definitions for the Real-Time Coaching Service
 */

import { JobStatus } from './common';

// WebSocket message types
export type CoachingMessageType = 'start' | 'hint' | 'error';

// Start coaching message (client -> server)
export interface CoachingStartMessage {
  type: 'start';
  session_id: string;
  language: string;
}

// Coaching hint message (server -> client)
export interface CoachingHintMessage {
  type: 'hint';
  message: string;
  timestamp: number;
}

// Error message (server -> client)
export interface CoachingErrorMessage {
  type: 'error';
  message: string;
  code: number;
}

// Union type for all coaching WebSocket messages
export type CoachingMessage = 
  | CoachingStartMessage 
  | CoachingHintMessage 
  | CoachingErrorMessage;