import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { ApiError } from './errorHandler';

// Extended request type with user information
export interface AuthRequest extends Request {
  user?: {
    id: string;
    [key: string]: any;
  };
}

/**
 * Authentication middleware for JWT or API Key validation
 */
export const authenticate = (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    // Get authorization header
    const authHeader = req.headers.authorization;
    
    if (!authHeader) {
      throw new ApiError(401, 'Authentication required');
    }

    // Check authentication type
    if (authHeader.startsWith('Bearer ')) {
      const token = authHeader.split(' ')[1];

      // Check if it's an API key
      if (token === process.env.API_KEY) {
        // API key authentication
        req.user = { id: 'api' };
        return next();
      }

      // JWT authentication
      try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET || '') as { id: string, [key: string]: any };
        req.user = decoded;
        return next();
      } catch (err) {
        throw new ApiError(401, 'Invalid token', 'The provided JWT token is invalid or expired');
      }
    }

    throw new ApiError(401, 'Invalid authentication format', 'Authorization header must use Bearer scheme');
  } catch (error) {
    next(error);
  }
};

/**
 * Optional auth middleware that sets user if token is valid but doesn't reject if missing
 */
export const optionalAuth = (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    // Get authorization header
    const authHeader = req.headers.authorization;
    
    if (!authHeader) {
      return next(); // Continue without authentication
    }

    // Same logic as authenticate middleware, but doesn't fail if no auth provided
    if (authHeader.startsWith('Bearer ')) {
      const token = authHeader.split(' ')[1];

      if (token === process.env.API_KEY) {
        req.user = { id: 'api' };
        return next();
      }

      try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET || '') as { id: string, [key: string]: any };
        req.user = decoded;
      } catch (err) {
        // Invalid token but we don't reject the request
      }
    }
    
    next();
  } catch (error) {
    next(error);
  }
};