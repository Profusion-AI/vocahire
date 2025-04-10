/**
 * Type definitions for the Interview Analytics Service
 */

import { BaseJobRequest, JobResponse, JobStatus, WordTiming } from './common';

// Request to create an analytics job
export interface AnalyticsJobRequest extends BaseJobRequest {
  transcript: string;
  word_timings: WordTiming[];
}

// Response for an analytics job creation
export interface AnalyticsJobCreationResponse extends JobResponse {
  // Just the base fields
}

// Complete analytics result
export interface AnalyticsResult extends JobResponse {
  speaking_time_seconds: number;
  interruptions: number;
  filler_word_count: number;
  pace_wpm: number; // words per minute
  custom_feedback: string;
  
  // Additional metrics that could be added in the future
  average_response_length?: number;
  question_response_ratio?: number;
  longest_pause_seconds?: number;
  most_frequent_filler_words?: {
    word: string;
    count: number;
  }[];
}

// Webhook callback payload for analytics completion
export interface AnalyticsWebhookPayload {
  job_id: string;
  status: JobStatus;
  speaking_time_seconds?: number;
  interruptions?: number;
  filler_word_count?: number;
  pace_wpm?: number;
  custom_feedback?: string;
  error?: string;
  timestamp: number;
}