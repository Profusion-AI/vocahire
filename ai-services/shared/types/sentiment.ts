/**
 * Type definitions for the Sentiment & Emotion Analysis Service
 */

import { BaseJobRequest, JobResponse, JobStatus } from './common';

// Sentiment value types
export type SentimentType = 'positive' | 'negative' | 'neutral' | 'mixed';

// Emotion entry
export interface Emotion {
  label: string;
  score: number; // 0-1 range representing confidence/intensity
}

// Request to create a sentiment analysis job
export interface SentimentJobRequest extends BaseJobRequest {
  transcript: string;
  language: string;
}

// Response for a sentiment job creation
export interface SentimentJobCreationResponse extends JobResponse {
  // Just the base fields
}

// Complete sentiment analysis result
export interface SentimentResult extends JobResponse {
  sentiment: SentimentType;
  confidence: number;
  emotions: Emotion[];
}

// Webhook callback payload for sentiment analysis completion
export interface SentimentWebhookPayload {
  job_id: string;
  status: JobStatus;
  sentiment?: SentimentType;
  confidence?: number;
  emotions?: Emotion[];
  error?: string;
  timestamp: number;
}