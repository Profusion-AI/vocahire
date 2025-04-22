import { Request, Response, NextFunction } from 'express';
import rateLimit from 'express-rate-limit';
import { ApiError } from './errorHandler';

/**
 * Rate limiting middleware to prevent abuse
 * Configurable via environment variables
 */
export const rateLimiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '60000'), // Default: 1 minute
  max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS || '100'), // Default: 100 requests per window
  standardHeaders: true, // Return rate limit info in the `RateLimit-*` headers
  legacyHeaders: false, // Disable the `X-RateLimit-*` headers
  
  // Custom handler for rate limit exceeded
  handler: (req: Request, res: Response, next: NextFunction) => {
    const error = new ApiError(
      429, 
      'Rate limit exceeded. Please retry later.',
      `Maximum of ${process.env.RATE_LIMIT_MAX_REQUESTS || '100'} requests per ${(parseInt(process.env.RATE_LIMIT_WINDOW_MS || '60000') / 1000 / 60)} minute(s) allowed`
    );
    
    // Add retry-after header (in seconds)
    res.setHeader('Retry-After', Math.ceil(parseInt(process.env.RATE_LIMIT_WINDOW_MS || '60000') / 1000).toString());
    
    next(error);
  }
});