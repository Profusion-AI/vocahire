import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { ApiError } from './errorHandler';

/**
 * Middleware to authenticate requests using JWT tokens
 */
export function authenticate(req: Request, res: Response, next: NextFunction) {
  try {
    // Get authorization header
    const authHeader = req.headers.authorization;
    
    if (!authHeader) {
      throw new ApiError(401, 'Authentication Required', 'No authorization header provided');
    }
    
    // Check if it's a Bearer token
    const parts = authHeader.split(' ');
    if (parts.length !== 2 || parts[0] !== 'Bearer') {
      throw new ApiError(401, 'Authentication Failed', 'Invalid authorization format. Use Bearer {token}');
    }
    
    const token = parts[1];
    
    // Verify the token
    // JWT_SECRET should be stored in environment variables
    const secret = process.env.JWT_SECRET || 'default_jwt_secret_for_development';
    
    try {
      const decoded = jwt.verify(token, secret);
      // Attach user info to the request
      (req as any).user = decoded;
      next();
    } catch (error) {
      throw new ApiError(401, 'Authentication Failed', 'Invalid or expired token');
    }
  } catch (error) {
    next(error);
  }
}
