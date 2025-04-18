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
      // Check if it's a field validation error to safely access 'path'
      if (err.type === 'field') {
        return `${err.msg}${err.path ? ` (${err.path})` : ''}`;
      }
      // Fallback for other error types (like alternative errors)
      return err.msg || JSON.stringify(err);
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