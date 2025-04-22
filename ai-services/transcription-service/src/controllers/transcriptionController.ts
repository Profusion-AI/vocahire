import { Request, Response, NextFunction } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { ApiError } from '../middlewares/errorHandler';
import { TranscriptionService } from '../services/transcriptionService';
<<<<<<< HEAD
import { JobStatus } from '../../../shared/types/common';
import { TranscriptionJobRequest, TranscriptionJobCreationResponse } from '../../../shared/types/transcription';
=======
import { JobStatus } from '@shared/common';
import { TranscriptionJobRequest, TranscriptionJobCreationResponse } from '@shared/transcription';
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf

export class TranscriptionController {
  private transcriptionService: TranscriptionService;

  constructor() {
    this.transcriptionService = new TranscriptionService();
  }

  /**
   * Create a new transcription job from an audio file
   */
  public createTranscriptionJob = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const jobRequest: TranscriptionJobRequest = req.body;
      
      // Generate a unique job ID
      const jobId = uuidv4();
      
      // Initialize the job
      await this.transcriptionService.createJob(jobId, jobRequest);
      
      // Return the job ID and status
      const response: TranscriptionJobCreationResponse = {
        job_id: jobId,
        status: 'queued' as JobStatus
      };
      
      res.status(201).json(response);
      
      // Process the job asynchronously
      this.transcriptionService.processJob(jobId, jobRequest).catch(err => {
        console.error(`Error processing job ${jobId}:`, err);
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * Get the status and results of a transcription job
   */
  public getTranscriptionJob = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { jobId } = req.params;
      
      // Check if job exists
      const job = await this.transcriptionService.getJob(jobId);
      
      if (!job) {
        throw new ApiError(404, 'Job not found', `Transcription job with ID ${jobId} does not exist`);
      }
      
      res.status(200).json(job);
    } catch (error) {
      next(error);
    }
  };

  /**
   * Cancel a transcription job
   */
  public cancelTranscriptionJob = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { jobId } = req.params;
      
      // Check if job exists and can be canceled
      const result = await this.transcriptionService.cancelJob(jobId);
      
      if (!result) {
        throw new ApiError(404, 'Job not found', `Transcription job with ID ${jobId} does not exist`);
      }
      
      res.status(200).json({
        job_id: jobId,
        status: 'cancelled' as JobStatus
      });
    } catch (error) {
      next(error);
    }
  };
}