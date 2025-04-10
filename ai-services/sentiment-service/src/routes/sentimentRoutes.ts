import { Router } from 'express';
import { body, param } from 'express-validator';
import { validateRequest } from '../middlewares/validation';
import { SentimentController } from '../controllers/sentimentController';

const router = Router();
const controller = new SentimentController();

/**
 * POST /v1/sentiment/jobs
 * Create a new sentiment analysis job from transcript text
 */
router.post('/sentiment/jobs', [
  body('transcript').isString().notEmpty().withMessage('Transcript text is required'),
  body('language').isString().withMessage('Language code is required'),
  body('metadata').isObject().withMessage('Metadata must be an object'),
  body('metadata.user_id').isString().withMessage('User ID is required in metadata'),
  body('metadata.session_id').isString().withMessage('Session ID is required in metadata'),
  body('callback_url').optional().isURL().withMessage('Callback URL must be a valid URL'),
  validateRequest
], controller.createSentimentJob);

/**
 * GET /v1/sentiment/jobs/:jobId
 * Get the status and results of a sentiment analysis job
 */
router.get('/sentiment/jobs/:jobId', [
  param('jobId').isString().isUUID().withMessage('Valid job ID is required'),
  validateRequest
], controller.getSentimentJob);

/**
 * POST /v1/sentiment/jobs/:jobId/cancel
 * Cancel a sentiment analysis job
 */
router.post('/sentiment/jobs/:jobId/cancel', [
  param('jobId').isString().isUUID().withMessage('Valid job ID is required'),
  validateRequest
], controller.cancelSentimentJob);

export default router;