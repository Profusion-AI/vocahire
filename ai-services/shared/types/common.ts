/**
 * Common types shared across all AI microservices
 */

// Job status values
export type JobStatus = 'queued' | 'processing' | 'completed' | 'failed' | 'cancelled';

// Common metadata passed across services
export interface Metadata {
  user_id: string;
  session_id: string;
  [key: string]: any; // Allow for flexible additional metadata
}

// Common error response format
export interface ApiError {
  error: {
    code: number;
    message: string;
    details?: string;
  };
}

// Health check response
export interface HealthCheckResponse {
  status: 'ok' | 'degraded' | 'failing';
  uptime_seconds: number;
  version: string;
  details?: {
    [key: string]: any;
  };
}

// Common job response format
export interface JobResponse {
  job_id: string;
  status: JobStatus;
}

// Word timing entry
export interface WordTiming {
  word: string;
  start: number; // seconds
  end: number;   // seconds
}

// Pause timing entry
export interface PauseTiming {
  start: number; // seconds
  end: number;   // seconds
}

// Base job creation request interface
export interface BaseJobRequest {
  metadata: Metadata;
  callback_url?: string;
}

// Base webhook callback payload
export interface WebhookCallback {
  job_id: string;
  status: JobStatus;
  timestamp: number;
}