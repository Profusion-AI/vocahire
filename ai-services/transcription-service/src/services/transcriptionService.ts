import axios from 'axios';
<<<<<<< HEAD
import { JobStatus } from '../../../shared/types/common';
import { 
  TranscriptionJobRequest, 
  TranscriptionResult, 
  WordTiming, 
  PacingInfo 
} from '../../../shared/types/transcription';
=======
import { JobStatus } from '@shared/common';
import {
  TranscriptionJobRequest,
  TranscriptionResult,
  WordTiming,
  PacingInfo
} from '@shared/transcription';
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf

// In-memory storage for job data (would be a database in production)
interface JobStorage {
  [jobId: string]: {
    data: TranscriptionResult;
    request: TranscriptionJobRequest;
  };
}

export class TranscriptionService {
  private jobs: JobStorage = {};

  /**
   * Create a new transcription job and initialize it in storage
   */
  public async createJob(jobId: string, jobRequest: TranscriptionJobRequest): Promise<void> {
    // Initialize the job with empty results and queued status
    this.jobs[jobId] = {
      data: {
        job_id: jobId,
        status: 'queued',
        transcript: '',
        words: [],
        filler_words: [],
        pacing: {
          words_per_minute: 0,
          pauses: []
        }
      },
      request: jobRequest
    };
  }

  /**
   * Process a transcription job asynchronously
   * This is a mock implementation that would connect to OpenAI/Whisper or another AI provider in production
   */
  public async processJob(jobId: string, jobRequest: TranscriptionJobRequest): Promise<void> {
    try {
      // Update status to processing
      if (this.jobs[jobId]) {
        this.jobs[jobId].data.status = 'processing';
      } else {
        throw new Error(`Job ${jobId} not found`);
      }

      // Simulate processing time
      await new Promise(resolve => setTimeout(resolve, 3000));

      // Mock transcription results
      const mockTranscript = "Hello, welcome to the interview. I'm excited to talk with you today about your experience.";
      
      // Generate mock word timings
      const words = mockTranscript.split(' ');
      const mockWordTimings: WordTiming[] = [];
      let currentTime = 0;
      
      words.forEach(word => {
        const start = currentTime;
        const end = start + (word.length * 0.05); // Roughly estimate word duration
        
        mockWordTimings.push({
          word,
          start,
          end
        });
        
        // Add a small gap between words
        currentTime = end + 0.1;
      });

      // Mock pacing information
      const mockPacing: PacingInfo = {
        words_per_minute: 150,
        pauses: [
          { start: 1.2, end: 1.5 },
          { start: 3.8, end: 4.2 }
        ]
      };

      // Update job with mock results
      this.jobs[jobId].data = {
        job_id: jobId,
        status: 'completed',
        transcript: mockTranscript,
        words: mockWordTimings,
        filler_words: ['um', 'uh'],
        pacing: mockPacing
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
   * Get a transcription job's status and results
   */
  public async getJob(jobId: string): Promise<TranscriptionResult | null> {
    return this.jobs[jobId]?.data || null;
  }

  /**
   * Cancel a transcription job if it's still in queue or processing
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
  private async sendCallback(url: string, data: TranscriptionResult): Promise<void> {
    await axios.post(url, data, {
      headers: {
        'Content-Type': 'application/json'
      }
    });
  }
}