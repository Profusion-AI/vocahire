import { Request, Response, NextFunction } from 'express';
import { validationResult, ValidationChain } from 'express-validator';
import { ApiError } from './errorHandler';

/**
 * Middleware to validate request using express-validator
 * @param req Express request object
 * @param res Express response object
 * @param next Express next function
 */
export function validateRequest(req: Request, res: Response, next: NextFunction) {
  const errors = validationResult(req);
  
  if (!errors.isEmpty()) {
    const errorMessages = errors.array().map(error => {
      if ('path' in error) {
        return `${error.path}: ${error.msg}`;
      } else {
        return error.msg;
      }
    }).join(', ');
    
    return next(new ApiError(400, 'Validation Error', errorMessages));
  }
  
  next();
}
