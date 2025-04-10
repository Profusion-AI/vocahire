import { Request, Response, NextFunction } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { ApiError } from '../middlewares/errorHandler';
import { SentimentService } from '../services/sentimentService';
import { JobStatus } from '../../../shared/types/common';
import { SentimentJobRequest, SentimentJobCreationResponse } from '../../../shared/types/sentiment';

export class SentimentController {
  private sentimentService: SentimentService;

  constructor() {
    this.sentimentService = new SentimentService();
  }

  /**
   * Create a new sentiment analysis job for transcript text
   */
  public createSentimentJob = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const jobRequest: SentimentJobRequest = req.body;
      
      // Generate a unique job ID
      const jobId = uuidv4();
      
      // Initialize the job
      await this.sentimentService.createJob(jobId, jobRequest);
      
      // Return the job ID and status
      const response: SentimentJobCreationResponse = {
        job_id: jobId,
        status: 'queued' as JobStatus
      };
      
      res.status(201).json(response);
      
      // Process the job asynchronously
      this.sentimentService.processJob(jobId, jobRequest).catch(err => {
        console.error(`Error processing job ${jobId}:`, err);
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * Get the status and results of a sentiment analysis job
   */
  public getSentimentJob = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { jobId } = req.params;
      
      // Check if job exists
      const job = await this.sentimentService.getJob(jobId);
      
      if (!job) {
        throw new ApiError(404, 'Job not found', `Sentiment analysis job with ID ${jobId} does not exist`);
      }
      
      res.status(200).json(job);
    } catch (error) {
      next(error);
    }
  };

  /**
   * Cancel a sentiment analysis job
   */
  public cancelSentimentJob = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { jobId } = req.params;
      
      // Check if job exists and can be canceled
      const result = await this.sentimentService.cancelJob(jobId);
      
      if (!result) {
        throw new ApiError(404, 'Job not found', `Sentiment analysis job with ID ${jobId} does not exist`);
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