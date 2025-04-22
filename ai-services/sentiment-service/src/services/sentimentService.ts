import axios from 'axios';
import { JobStatus } from '../../../shared/types/common';
import { 
  SentimentJobRequest, 
  SentimentResult,
  SentimentType,
  Emotion 
} from '../../../shared/types/sentiment';

// In-memory storage for job data (would be a database in production)
interface JobStorage {
  [jobId: string]: {
    data: SentimentResult;
    request: SentimentJobRequest;
  };
}

export class SentimentService {
  private jobs: JobStorage = {};

  /**
   * Create a new sentiment analysis job and initialize it in storage
   */
  public async createJob(jobId: string, jobRequest: SentimentJobRequest): Promise<void> {
    // Initialize the job with empty results and queued status
    this.jobs[jobId] = {
      data: {
        job_id: jobId,
        status: 'queued',
        sentiment: 'neutral', // Default sentiment
        confidence: 0,
        emotions: []
      },
      request: jobRequest
    };
  }

  /**
   * Process a sentiment analysis job asynchronously
   * This is a mock implementation that would connect to an AI provider in production
   */
  public async processJob(jobId: string, jobRequest: SentimentJobRequest): Promise<void> {
    try {
      // Update status to processing
      if (this.jobs[jobId]) {
        this.jobs[jobId].data.status = 'processing';
      } else {
        throw new Error(`Job ${jobId} not found`);
      }

      // Simulate processing time
      await new Promise(resolve => setTimeout(resolve, 2000));

      // Mock sentiment analysis results based on transcript content
      const transcript = jobRequest.transcript.toLowerCase();
      
      // Simple keyword-based sentiment analysis (mock)
      let sentiment: SentimentType = 'neutral';
      let confidence = 0.7;
      
      if (transcript.includes('happy') || 
          transcript.includes('excited') || 
          transcript.includes('great')) {
        sentiment = 'positive';
        confidence = 0.85;
      } else if (transcript.includes('sad') || 
                transcript.includes('disappointed') || 
                transcript.includes('problem')) {
        sentiment = 'negative';
        confidence = 0.75;
      } else if (transcript.includes('however') || 
                transcript.includes('but') || 
                transcript.includes('although')) {
        sentiment = 'mixed';
        confidence = 0.65;
      }
      
      // Mock emotions analysis
      const emotions: Emotion[] = [];
      
      if (transcript.includes('excited') || transcript.includes('happy')) {
        emotions.push({ label: 'happy', score: 0.8 });
      }
      
      if (transcript.includes('nervous')) {
        emotions.push({ label: 'nervous', score: 0.7 });
      }
      
      if (transcript.includes('confident')) {
        emotions.push({ label: 'confident', score: 0.9 });
      }
      
      if (transcript.includes('confused')) {
        emotions.push({ label: 'confused', score: 0.6 });
      }
      
      // If no emotions were detected, add some defaults based on sentiment
      if (emotions.length === 0) {
        if (sentiment === 'positive') {
          emotions.push({ label: 'satisfied', score: 0.6 });
        } else if (sentiment === 'negative') {
          emotions.push({ label: 'disappointed', score: 0.6 });
        } else {
          emotions.push({ label: 'neutral', score: 0.8 });
        }
      }

      // Update job with mock results
      this.jobs[jobId].data = {
        job_id: jobId,
        status: 'completed',
        sentiment,
        confidence,
        emotions
      };

      // If a callback URL was provided, send the results
      if (jobRequest.callback_url) {
        try {
          await this.sendCallback(jobRequest.callback_url, this.jobs[jobId].data);
        } catch (callbackError) {
          console.error(`Error sending callback for job ${jobId}:`, callbackError);
          // Note: We don't fail the job if the callback fails
        }
      }
    } catch (error) {
      // Update job status to failed
      if (this.jobs[jobId]) {
        this.jobs[jobId].data.status = 'failed';
      }
      throw error;
    }
  }

  /**
   * Get a sentiment analysis job's status and results
   */
  public async getJob(jobId: string): Promise<SentimentResult | null> {
    return this.jobs[jobId]?.data || null;
  }

  /**
   * Cancel a sentiment analysis job if it's still in queue or processing
   */
  public async cancelJob(jobId: string): Promise<boolean> {
    const job = this.jobs[jobId];
    
    if (!job) {
      return false;
    }

    // Can only cancel if job is queued or processing
    if (job.data.status === 'queued' || job.data.status === 'processing') {
      job.data.status = 'cancelled';
      return true;
    }

    return false;
  }

  /**
   * Send results to the callback URL provided in the job request
   */
  private async sendCallback(url: string, data: SentimentResult): Promise<void> {
    await axios.post(url, data, {
      headers: {
        'Content-Type': 'application/json'
      }
    });
  }
}