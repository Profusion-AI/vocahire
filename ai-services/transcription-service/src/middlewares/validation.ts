import { Request, Response, NextFunction } from 'express';
import { validationResult } from 'express-validator';
import { ApiError } from './errorHandler';

/**
 * Middleware to check validation results from express-validator
 * If there are validation errors, returns a 400 Bad Request response
 */
export const validateRequest = (
  req: Request, 
  res: Response, 
  next: NextFunction
) => {
  const errors = validationResult(req);
  
  if (!errors.isEmpty()) {
    // Extract validation error details
    const errorMessages = errors.array().map(err => {
      if ('msg' in err) {
        return `${err.msg}${err.param ? ` (${err.param})` : ''}`;
      }
      return JSON.stringify(err);
    });

    // Create an error with the details
    const error = new ApiError(
      400,
      'Validation failed',
      errorMessages.join(', ')
    );
    
    next(error);
    return;
  }
  
  next();
};