import { Request, Response, NextFunction } from 'express';

/**
 * Standard error object format
 */
export interface ApiErrorResponse {
  error: {
    code: number;
    message: string;
    details?: string;
  };
}

/**
 * Custom error class with HTTP status code
 */
export class ApiError extends Error {
  statusCode: number;
  details?: string;

  constructor(statusCode: number, message: string, details?: string) {
    super(message);
    this.statusCode = statusCode;
    this.details = details;
    Error.captureStackTrace(this, this.constructor);
  }
}

/**
 * Global error handling middleware
 */
export const errorHandler = (
  err: Error | ApiError,
  req: Request,
  res: Response,
  next: NextFunction
) => {
  console.error(`Error: ${err.message}`);
  
  // Default error structure
  const errorResponse: ApiErrorResponse = {
    error: {
      code: 500,
      message: 'Internal Server Error'
    }
  };

  // If it's our custom API error, use its details
  if (err instanceof ApiError) {
    errorResponse.error.code = err.statusCode;
    errorResponse.error.message = err.message;
    if (err.details) {
      errorResponse.error.details = err.details;
    }
  } else {
    // For development, include the original error message
    if (process.env.NODE_ENV !== 'production') {
      errorResponse.error.message = err.message;
    }
  }

  // Send the error response
  res.status(errorResponse.error.code).json(errorResponse);
};