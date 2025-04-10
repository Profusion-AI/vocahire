import { Router } from 'express';
import { body, param } from 'express-validator';
import { validateRequest } from '../middlewares/validation';
import { TranscriptionController } from '../controllers/transcriptionController';

const router = Router();
const controller = new TranscriptionController();

/**
 * POST /v1/transcription/jobs
 * Create a new transcription job from an audio file
 */
router.post('/transcription/jobs', [
  body('file_url').isURL().withMessage('Valid file URL is required'),
  body('language').isString().withMessage('Language code is required'),
  body('metadata').isObject().withMessage('Metadata must be an object'),
  body('metadata.user_id').isString().withMessage('User ID is required in metadata'),
  body('metadata.session_id').isString().withMessage('Session ID is required in metadata'),
  body('callback_url').optional().isURL().withMessage('Callback URL must be a valid URL'),
  validateRequest
], controller.createTranscriptionJob);

/**
 * GET /v1/transcription/jobs/:jobId
 * Get the status and results of a transcription job
 */
router.get('/transcription/jobs/:jobId', [
  param('jobId').isString().isUUID().withMessage('Valid job ID is required'),
  validateRequest
], controller.getTranscriptionJob);

/**
 * POST /v1/transcription/jobs/:jobId/cancel
 * Cancel a transcription job
 */
router.post('/transcription/jobs/:jobId/cancel', [
  param('jobId').isString().isUUID().withMessage('Valid job ID is required'),
  validateRequest
], controller.cancelTranscriptionJob);

export default router;